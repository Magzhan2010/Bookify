"""
Bookify AI — бэкенд помощника (FastAPI).

Схема: Next.js (чат) → этот сервис → RAG (база знаний + каталог) → контекст и промпт →
модель в облаке (Groq — Llama, или OpenRouter — бесплатная модель) → ответ с книгами.
Если модель недоступна или кончился лимит — отвечаем найденным фактом из базы знаний.
"""
import os
import re
import time
from pathlib import Path

import httpx
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from llm import configured, generate, quick
from rag import BM25, book_doc, load_knowledge

BOOKIFY_URL = os.environ.get("BOOKIFY_URL", "https://bookify-dls.vercel.app").rstrip("/")
ASSISTANT_NAME = os.environ.get("ASSISTANT_NAME", "Sana")
ASSISTANT_MODEL = os.environ.get("ASSISTANT_MODEL", "Sana Tau 1.1")
ORIGINS = [o.strip() for o in os.environ.get(
    "ALLOWED_ORIGINS", "https://bookify-dls.vercel.app,http://localhost:3000"
).split(",") if o.strip()]

app = FastAPI(title="Bookify AI", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=ORIGINS,
    allow_origin_regex=r"https://bookify-[a-z0-9-]+-magzhan2010s-projects\.vercel\.app",
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

# ---------- База знаний ----------
KNOWLEDGE = load_knowledge(Path(__file__).with_name("knowledge.md"))
KNOWLEDGE_INDEX = BM25([f"{c['title']} {c['title']} {c['text']}" for c in KNOWLEDGE])

# ---------- Каталог (кеш на 10 минут) ----------
_catalog = {"at": 0.0, "books": [], "index": None}
CATALOG_TTL = 600


async def catalog() -> tuple[list[dict], BM25 | None]:
    if time.time() - _catalog["at"] < CATALOG_TTL and _catalog["books"]:
        return _catalog["books"], _catalog["index"]
    try:
        async with httpx.AsyncClient(timeout=8) as client:
            r = await client.get(f"{BOOKIFY_URL}/api/books", params={"allBooks": "true"})
            r.raise_for_status()
            books = [b for b in r.json() if isinstance(b, dict)]
    except Exception as e:  # каталог недоступен — отвечаем без книг
        print("[catalog]", repr(e))
        return _catalog["books"], _catalog["index"]
    _catalog.update(at=time.time(), books=books, genres=top_genres(books),
                    index=BM25([book_doc(b) for b in books]) if books else None)
    return books, _catalog["index"]


async def popular(limit: int = 4) -> list[dict]:
    """Каталог Bookify уже сортирует по популярности."""
    try:
        async with httpx.AsyncClient(timeout=8) as client:
            r = await client.get(f"{BOOKIFY_URL}/api/books", params={"limit": str(limit)})
            r.raise_for_status()
            return [b for b in r.json() if isinstance(b, dict)][:limit]
    except Exception as e:
        print("[popular]", repr(e))
        return []


def short_book(b: dict) -> dict:
    return {
        "id": b.get("id"),
        "title": b.get("title"),
        "author": b.get("author"),
        "genre": b.get("genre"),
        "cover_url": b.get("cover_url"),
        "pages": b.get("pages"),
        "available": (b.get("available_copies") or 0) > 0,
        "url": f"/books/{b.get('id')}",
    }


RECOMMEND = re.compile(
    r"посовет|совет|рекоменд|почитать|прочитать|что прочит|похож|подбер|нрав|любл|увлека|интерес|жанр|"
    r"книг[аиу]? (про|о|об)\b|про что|кітап|ұна|оқығым|"
    r"(что-нибудь|что-то|чего-нибудь)\s+(про|о|об|по)\b|есть\s+(ли\s+)?(книг|что)",
    re.I,
)
BOOKISH = re.compile(r"книг|кітап|автор|роман|прочит|читал", re.I)
GREETING = re.compile(r"^\s*(привет|салем|сәлем|здравствуй|hi|hello|добрый)\b", re.I)


TOPIC_CUT = re.compile(
    r"^(мне|я|а|ну|очень|сильно|посоветуй|порекомендуй|подбери|хочу|можно|дай|покажи|нравит\w*|нравятся|люблю|интересует|"
    r"почитать|прочитать|книг\w*|что-нибудь|что-то|какую|какие|про|о|об|по|на|тему)\s+",
    re.I,
)


def topic_of(q: str) -> str:
    """«мне нравится история казахстана» → «про историю казахстана» — для живого ответа без ИИ."""
    t = q.strip().rstrip("?!.").lower()
    for _ in range(6):
        nt = TOPIC_CUT.sub("", t)
        if nt == t:
            break
        t = nt
    t = t.strip()
    if not t or len(t) > 40:
        return ""
    return f"на тему «{t}»"


# Слова просьбы («посоветуй интересную книгу») не говорят о теме — по ним каталог не ищем
REQUEST_WORDS = re.compile(
    r"^(посов|порек|рекоменд|подбер|интерес|книг|хочу|мне|нрав|любл|почит|прочит|про$|о$|об$|какую|какой|какие|"
    r"что-нибудь|что-то|можно|пожалуйста|дай|покажи|кітап|ұсын|есть$|ли$|что$|у$|вас$|нас$)",
    re.I,
)


def catalog_query(q: str) -> str:
    words = [w for w in re.findall(r"[\w-]+", q) if not REQUEST_WORDS.match(w)]
    return " ".join(words)


def top_genres(books: list[dict], n: int = 70) -> str:
    cnt: dict[str, int] = {}
    for b in books:
        for g in re.split(r"[/,]", b.get("genre") or ""):
            g = g.strip()
            if g:
                cnt[g] = cnt.get(g, 0) + 1
    return ", ".join(sorted(cnt, key=cnt.get, reverse=True)[:n])


async def search_terms(q: str, genres: str, earlier: list[str] | None = None) -> str:
    """Слова в названиях книг редко совпадают с просьбой: «про программистов» → в каталоге «Стив Джобс».
    Поэтому сначала просим лёгкую модель расписать тему словами, по которым такие книги находятся."""
    text = await quick([
        {"role": "system", "content": (
            "Ты библиотекарь школьной библиотеки. В ней в основном художественные книги, деловая литература, "
            "саморазвитие, психология, биографии, научпоп и энциклопедии; специальных учебников и технических книг почти нет. "
            f"Жанры в каталоге: {genres}.\n"
            "Ученик пишет помощнику библиотеки. Ученики бывают маленькие: пишут с ошибками, без запятых, коротко. "
            "Пойми, что он имеет в виду. Если он хочет книгу, говорит о теме, которая ему интересна, о цели или мечте "
            "(например, поступить в зарубежный вуз, стать программистом, похудеть, подружиться), "
            "напиши 12–18 слов для поиска книг, которые помогут, по названиям, жанрам и описаниям: "
            "тему и близкие темы; подходящие жанры из списка; известных людей, о которых пишут биографии по этой теме, "
            "и компании, связанные с темой. Имена пиши по-русски, как в русских изданиях (Стив Джобс, а не Steve Jobs). "
            "Если в просьбе опечатка, пиши слова правильно. Только слова через запятую, без пояснений. "
            "Если сообщение продолжает разговор («есть же, я видел», «а ещё?»), тему бери из прошлых сообщений. "
            "Если ученик называет книгу или автора, обязательно включи это название и автора. "
            "Ответь одним словом НЕТ, только если темы нет совсем (например, «посоветуй что-нибудь») "
            "или это вопрос о правилах, баллах, отзывах, работе сайта или приветствие."
        )},
        {"role": "user", "content": (
            ("Прошлые сообщения ученика: " + " | ".join(earlier) + "\nНовое сообщение: " + q) if earlier else q
        )},
    ])
    if not text or text.strip().upper().startswith("НЕТ"):
        return ""
    words, seen = [], set()
    for w in re.split(r"[,\n;]+", text):
        w = w.strip(" .«»\"'-")
        if w and w.lower() not in seen and len(w) < 40:
            seen.add(w.lower())
            words.append(w)
    return ", ".join(words[:18])


def mentioned(answer: str, books: list[dict]) -> list[dict]:
    """Под ответом показываем только те книги, которые Sana назвала."""
    return find_books(answer, books)


def _norm(t: str) -> str:
    return " ".join(re.sub(r"[^\w\s]", " ", (t or "").lower().replace("ё", "е")).split())


def _head(b: dict) -> str:
    return _norm(re.split(r"\s*[/.:(]\s*", b.get("title") or "")[0])


def _full(b: dict) -> str:
    return _norm((b.get("title") or "").split("/")[0])


def _pick_same_title(cands: list[dict], n: str) -> list[dict]:
    """Книг с одинаковым названием бывает несколько («Илон Маск» Айзексона и Вэнса) — берём ту, чей автор упомянут."""
    by_title = {}
    for b in cands:
        surname = _norm((b.get("author") or "").split(",")[0]).split()[-1:] or [""]
        score = 1 if surname[0] and surname[0] in n else 0
        t = _full(b)
        if t not in by_title or score > by_title[t][0]:
            by_title[t] = (score, b)
    return [v[1] for v in by_title.values()]


def find_books(text: str, books: list[dict]) -> list[dict]:
    """Какие книги названы в тексте. Sana пишет названия в «ёлочках» — сначала ищем по ним и только целиком,
    иначе «научно-фантастический роман» в описании ловит книгу с названием «Фантастический роман»."""
    n = _norm(text)
    quoted = [_norm(x) for x in re.findall(r"«([^»]+)»", text or "") if x.strip()]
    if quoted:
        picked = []
        for x in quoted:
            parts = lambda b: [_norm(t) for t in (b.get("title") or "").split("/") if t.strip()]
            loose = [b for b in books if x in parts(b)] \
                or [b for b in books if x == _head(b)] \
                or [b for b in books if len(x) >= 3 and any(t.startswith(x + " ") or x.startswith(t + " ") for t in parts(b))]
            for b in _pick_same_title(loose, n):
                if b not in picked:
                    picked.append(b)
        return [b for b in books if b in picked]
    # без кавычек — по вхождению названия
    full = [b for b in books if _full(b) and _full(b) in n]
    full = [b for b in full if not any(_full(b) != _full(o) and _full(b) in _full(o) for o in full)]
    picked = _pick_same_title(full, n)
    heads = {_head(b) for b in picked}
    for b in books:
        h = _head(b)
        if b not in picked and h and len(h) > 3 and h in n and h not in heads:
            heads.add(h)
            picked.append(b)
    return [b for b in books if b in picked]


def split_answer(answer: str, books: list[dict]) -> dict | None:
    """Разбирает ответ Sana на «вступление → книга + пара слов о ней → вывод»,
    чтобы на сайте рассказ о книге стоял рядом с её обложкой."""
    lines = [l.strip() for l in (answer or "").split("\n") if l.strip()]
    intro, picks, pending = [], [], []
    for line in lines:
        hits = find_books(line, [b for b in books if all(p["book"]["id"] != b["id"] for p in picks)])
        if len(hits) > 1:
            return None  # две книги в одной строке («A и B — обе про…») — не делим, покажем как раньше
        if not hits:
            (pending if picks else intro).append(line)
            continue
        if picks and pending:
            picks[-1]["note"] = " ".join([picks[-1]["note"], *pending]).strip()
            pending = []
        b = hits[0]
        note = re.sub(r"^\s*[-–—•*\d.)]*\s*«[^»]*»\s*", "", line)
        if b.get("author"):
            note = re.sub(r"^[—–-]?\s*" + re.escape(b["author"]) + r"\s*", "", note)
        note = re.sub(r"^[\s:—–-]+", "", note).strip()
        picks.append({"book": b, "note": note[:1].upper() + note[1:]})
    if not picks:
        return None
    return {"intro": " ".join(intro), "picks": picks, "outro": " ".join(pending)}


class ChatIn(BaseModel):
    question: str = Field(min_length=1, max_length=500)
    client_id: str = Field(default="", max_length=64)
    history: list[dict] = Field(default_factory=list, max_length=6)


# Лимиты в памяти: на бесплатных функциях каждый экземпляр считает отдельно, так что это мягкая защита.
# Вся школа выходит в интернет с одного IP, поэтому основной лимит — по устройству (client_id из браузера).
_hits: dict[str, list[float]] = {}


def rate_limited(key: str, per_window: int, window: int) -> bool:
    now = time.time()
    arr = [t for t in _hits.get(key, []) if now - t < window]
    arr.append(now)
    _hits[key] = arr
    return len(arr) > per_window


@app.get("/")
@app.get("/health")
def health():
    return {"ok": True, "name": ASSISTANT_NAME, "version": ASSISTANT_MODEL, "knowledge": len(KNOWLEDGE), "llm": configured()}


@app.post("/chat")
async def chat(body: ChatIn, request: Request):
    ip = (request.headers.get("x-forwarded-for") or "").split(",")[0].strip() or "?"
    device = body.client_id or ip
    if rate_limited(f"m:{device}", 6, 60) or rate_limited(f"ip:{ip}", 120, 60):
        raise HTTPException(429, "Слишком много вопросов подряд, подожди минуту")
    use_llm = not rate_limited(f"d:{device}", 25, 86400)  # после 25 вопросов в день — только база знаний

    q = body.question.strip()
    asked_books = bool(RECOMMEND.search(q))
    books_all, index = await catalog()
    cq = catalog_query(q)

    # 1. RAG: база знаний
    rule_hits = KNOWLEDGE_INDEX.top(q, k=3, min_score=0.8)
    about_rules = bool(rule_hits and rule_hits[0][1] >= 3)

    # Хочет ли ученик книги? Словами это говорят по-разному («а если ещё интересно наблюдать за историей IT»),
    # поэтому кроме явной просьбы спрашиваем модель: это продолжение разговора о книгах, или вопрос
    # не про правила и не приветствие. Модель же расписывает тему словами для поиска.
    after_books = any(m.get("role") == "assistant" and "«" in str(m.get("content", "")) for m in body.history[-2:])
    maybe_books = asked_books or after_books or not (about_rules or GREETING.search(q))
    earlier = [str(m.get("content", ""))[:200] for m in body.history[-4:] if m.get("role") == "user"]
    # Если ученик прямо попросил и слова сами хорошо находят книги («книги про космос») — модель для поиска не зовём,
    # бережём дневной лимит. Иначе просим модель понять тему.
    direct = index.top(cq, k=3, min_score=1.5) if (index and cq) else []
    strong = asked_books and len(direct) >= 3 and direct[2][1] >= 5 and not after_books
    need_terms = use_llm and maybe_books and (cq or after_books) and not strong
    terms = await search_terms(q, _catalog.get("genres", ""), earlier) if need_terms else ""
    wants_books = asked_books or bool(terms)

    # Просьба посоветовать книгу — это не вопрос по правилам, поэтому из базы знаний берём только точные совпадения
    hits = [h for h in rule_hits if h[1] >= 4.0] if wants_books else rule_hits
    facts = [KNOWLEDGE[i] for i, _ in hits]

    # 2. RAG: каталог. Книги показываем, когда просят совет или явно спрашивают про книгу
    found, query = [], cq
    if wants_books:
        # если модель расписала тему — ищем по её словам (в них исправлены опечатки), иначе по словам ученика
        query = terms or cq
        ranked = index.top(query, k=10, min_score=1.5) if index and query else []
        found = [books_all[i] for i, _ in ranked]
        if not cq:  # тема не названа — советуем из популярного
            found = await popular(6)
    else:
        ranked = index.top(cq, k=4, min_score=1.5) if index and cq else []
        if ranked and ranked[0][1] >= 6 and BOOKISH.search(q) and not about_rules:
            found = [books_all[i] for i, s in ranked if s >= 6]
    books = [short_book(b) for b in found]
    about = {b.get("id"): (b.get("description") or "").replace("\n", " ")[:160] for b in found}

    # 3. Промпт для модели
    context = "\n".join(f"- {f['title']}: {f['text']}" for f in facts) or "- (по этому вопросу в базе знаний ничего нет)"
    book_lines = "\n".join(
        f"- «{b['title']}» — {b['author']}" + (f" ({b['genre']})" if b.get("genre") else "")
        + (f": {about[b['id']]}" if about.get(b["id"]) else "")
        for b in books
    ) or "- (в каталоге ничего не найдено)"
    system = (
        f"Ты — {ASSISTANT_NAME} (по-русски Сана), ИИ-помощник школьной библиотеки Bookify (школа DLS). "
        f"Твоя версия — {ASSISTANT_MODEL}: так и отвечай, если спросят, какая ты модель или версия. "
        "Отвечай на языке вопроса (русский, казахский или английский), коротко: 1–3 предложения, дружелюбно. "
        "Правила, сроки, баллы и работу сайта объясняй только по разделу ФАКТЫ. "
        "Если просят посоветовать книгу — выбери из раздела КНИГИ 1–3 книги, которые действительно подходят к просьбе, "
        "назови их точно, как в каталоге, и одной фразой скажи, чем каждая связана с темой. Других книг не придумывай. "
        "Каждую книгу пиши с новой строки так: «Название» — чем она интересна. Автора не повторяй, он виден на карточке. "
        "Общие слова, если нужны, — отдельной строкой до книг или после. "
        "Раздел КНИГИ — это результат поиска, в нём бывают книги не по теме: их не советуй. "
        "Если книг прямо по теме нет, но есть близкие (например, биографии людей этой профессии или книги о смежной теме), "
        "посоветуй их и честно скажи, что это близкое по теме. "
        "Говори, что книг не нашлось, только если в разделе КНИГИ нет ни точных, ни близких. "
        "Если ученик говорит о цели (поступить в вуз, выучить язык), можешь одной фразой подсказать по делу и посоветовать книги, которые помогут. "
        "Если ученик называет книгу или говорит, что видел её, а в разделе КНИГИ её нет — не спорь: скажи, что в каталоге сайта "
        "не нашла её, попроси написать точное название или автора, проверить на сайте поиском или спросить библиотекаря, и предложи близкие. "
        "Ученики бывают маленькие и пишут с ошибками — понимай смысл и отвечай просто. "
        "Говори «Точно не знаю, лучше спроси библиотекаря» только когда ни ФАКТЫ, ни КНИГИ не помогают ответить. "
        "Не проси и не называй пароли и личные данные. Не используй markdown и списки."
        f"\n\nФАКТЫ:\n{context}\n\nКНИГИ:\n{book_lines}"
    )
    history = [
        {"role": m.get("role"), "content": str(m.get("content", ""))[:500]}
        for m in body.history[-4:]
        if m.get("role") in ("user", "assistant")
    ]
    messages = [{"role": "system", "content": system}, *history, {"role": "user", "content": q}]

    # Ответ без ИИ: если модель не включена, показываем найденный факт
    topic = topic_of(q)
    if wants_books and books:
        fallback = "Нашёл в каталоге книги по твоей теме. Посмотри, может, что-то зацепит:" if topic else "Вот что есть в каталоге, попробуй:"
    elif wants_books:
        fallback = "По такой теме в каталоге ничего не нашёл. Попробуй другое слово, например жанр или автора."
    elif GREETING.search(q) and not facts:
        fallback = f"Привет! Я {ASSISTANT_NAME}. Спроси про книги, баллы, отзывы или проблему с сайтом."
    elif facts:
        fallback = facts[0]["text"]
    elif books:
        fallback = "Вот что нашёл в каталоге:"
    else:
        fallback = "Тут я не уверен. Спроси про книги, баллы или отзывы — или обратись к библиотекарю."

    # 4. Ответ модели (если ключ есть, лимит не кончился и провайдер ответил)
    llm = await generate(messages) if use_llm else None

    shown = mentioned(llm["text"], books) if (llm and wants_books) else books
    layout = split_answer(llm["text"], shown) if (llm and shown) else None

    return {
        "answer": llm["text"] if llm else None,
        "provider": llm["provider"] if llm else None,
        "model": llm["model"] if llm else None,
        "limit_reached": not use_llm,
        "messages": messages,
        "fallback": fallback,
        "books": shown,
        "layout": layout,
        "sources": [f["title"] for f in facts],
        "search": query,
        "busy": bool(use_llm and not llm),  # ИИ не ответил (лимит Groq или сбой) — показали ответ без ИИ
    }
