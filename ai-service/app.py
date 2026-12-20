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

from llm import configured, generate
from rag import BM25, book_doc, load_knowledge

BOOKIFY_URL = os.environ.get("BOOKIFY_URL", "https://bookify-dls.vercel.app").rstrip("/")
ASSISTANT_NAME = os.environ.get("ASSISTANT_NAME", "Sana")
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
    _catalog.update(at=time.time(), books=books, index=BM25([book_doc(b) for b in books]) if books else None)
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
    r"книг[аиу]? (про|о|об)\b|про что|кітап|ұна|оқығым",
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
    r"что-нибудь|что-то|можно|пожалуйста|дай|покажи|кітап|ұсын)",
    re.I,
)


def catalog_query(q: str) -> str:
    words = [w for w in re.findall(r"[\w-]+", q) if not REQUEST_WORDS.match(w)]
    return " ".join(words)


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
    return {"ok": True, "name": ASSISTANT_NAME, "knowledge": len(KNOWLEDGE), "llm": configured()}


@app.post("/chat")
async def chat(body: ChatIn, request: Request):
    ip = (request.headers.get("x-forwarded-for") or "").split(",")[0].strip() or "?"
    device = body.client_id or ip
    if rate_limited(f"m:{device}", 6, 60) or rate_limited(f"ip:{ip}", 120, 60):
        raise HTTPException(429, "Слишком много вопросов подряд, подожди минуту")
    use_llm = not rate_limited(f"d:{device}", 25, 86400)  # после 25 вопросов в день — только база знаний

    q = body.question.strip()
    wants_books = bool(RECOMMEND.search(q))

    # 1. RAG: база знаний. Просьба посоветовать книгу — это не вопрос по правилам,
    #    поэтому для неё берём только очень точные совпадения.
    hits = KNOWLEDGE_INDEX.top(q, k=3, min_score=4.0 if wants_books else 0.8)
    facts = [KNOWLEDGE[i] for i, _ in hits]

    # 2. RAG: каталог. Книги показываем, когда просят совет или явно спрашивают про книгу
    books_all, index = await catalog()
    cq = catalog_query(q)
    ranked = index.top(cq, k=4, min_score=1.5) if index and cq else []
    found = []
    if wants_books:
        found = [books_all[i] for i, _ in ranked] or await popular(4)
    elif ranked and ranked[0][1] >= 6 and BOOKISH.search(q) and not (hits and hits[0][1] >= 3):
        found = [books_all[i] for i, s in ranked if s >= 6]
    books = [short_book(b) for b in found]

    # 3. Промпт для модели
    context = "\n".join(f"- {f['title']}: {f['text']}" for f in facts) or "- (по этому вопросу в базе знаний ничего нет)"
    book_lines = "\n".join(
        f"- «{b['title']}» — {b['author']}" + (f" ({b['genre']})" if b.get("genre") else "") for b in books
    ) or "- (подходящих книг не найдено)"
    system = (
        f"Ты — {ASSISTANT_NAME} (по-русски Сана), ИИ-помощник школьной библиотеки Bookify (школа DLS). "
        "Отвечай на языке вопроса (русский, казахский или английский), коротко: 1–3 предложения, дружелюбно. "
        "Правила, сроки, баллы и работу сайта объясняй только по разделу ФАКТЫ. "
        "Если просят посоветовать книгу — выбери 1–2 книги из раздела КНИГИ, назови их точно и одной фразой скажи, чем они интересны; "
        "других книг не придумывай. "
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

    return {
        "answer": llm["text"] if llm else None,
        "provider": llm["provider"] if llm else None,
        "model": llm["model"] if llm else None,
        "limit_reached": not use_llm,
        "messages": messages,
        "fallback": fallback,
        "books": books,
        "sources": [f["title"] for f in facts],
    }
