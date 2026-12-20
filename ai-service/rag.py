"""
RAG без тяжёлых библиотек: поиск BM25 по базе знаний и каталогу книг.
Без PyTorch и моделей, чтобы сервис влезал в бесплатную функцию Vercel.
"""
import math
import re
from collections import Counter
from pathlib import Path

WORD = re.compile(r"[a-zа-яёәғқңөұүһі0-9]+", re.IGNORECASE)
STOP = set(
    "и в во на не что как а но или к ко у о об от до по за из для с со же ли бы то это мне мой моя меня я ты "
    "такое такой так тут там он она мы вы они есть быть можно нужно надо где когда почему какой какая какие ещё еще уже очень "
    "the a an of to is in".split()
)


def tokens(text: str) -> list[str]:
    """Слова в нижнем регистре с грубой обрезкой окончаний: «книги», «книгу», «книга» → «книг»."""
    out = []
    for w in WORD.findall((text or "").lower().replace("ё", "е")):
        if w in STOP or len(w) < 2:
            continue
        out.append(w[:5] if len(w) > 5 else w)
    return out


class BM25:
    def __init__(self, docs: list[str], k1: float = 1.4, b: float = 0.75):
        self.k1, self.b = k1, b
        self.docs = [tokens(d) for d in docs]
        self.tf = [Counter(d) for d in self.docs]
        self.avg = sum(len(d) for d in self.docs) / max(len(self.docs), 1)
        df = Counter(t for d in self.docs for t in set(d))
        n = len(self.docs)
        self.idf = {t: math.log(1 + (n - f + 0.5) / (f + 0.5)) for t, f in df.items()}

    def scores(self, query: str) -> list[float]:
        q = tokens(query)
        res = []
        for doc, tf in zip(self.docs, self.tf):
            s = 0.0
            norm = self.k1 * (1 - self.b + self.b * len(doc) / (self.avg or 1))
            for t in q:
                f = tf.get(t)
                if f:
                    s += self.idf.get(t, 0) * f * (self.k1 + 1) / (f + norm)
            res.append(s)
        return res

    def top(self, query: str, k: int, min_score: float = 0.0) -> list[tuple[int, float]]:
        sc = self.scores(query)
        ranked = sorted(range(len(sc)), key=lambda i: sc[i], reverse=True)
        return [(i, sc[i]) for i in ranked[:k] if sc[i] > min_score]


def load_knowledge(path: Path) -> list[dict]:
    """Разделы «## Заголовок» из knowledge.md."""
    chunks, title, lines = [], None, []
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.startswith("## "):
            if title:
                chunks.append({"title": title, "text": " ".join(lines).strip()})
            title, lines = line[3:].strip(), []
        elif title and line.strip():
            lines.append(line.strip())
    if title:
        chunks.append({"title": title, "text": " ".join(lines).strip()})
    return chunks


def book_doc(b: dict) -> str:
    # Название и автор важнее описания — повторяем их, чтобы весили больше
    return " ".join(
        [b.get("title") or ""] * 3 + [b.get("author") or ""] * 2 + [b.get("genre") or "", b.get("tags") or "", b.get("description") or ""]
    )
