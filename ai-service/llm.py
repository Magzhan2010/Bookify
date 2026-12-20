"""
Где думает модель: бесплатные облачные API. Пробуем по очереди, первый ответивший — победил.

  1. Groq — Llama (если в Vercel есть GROQ_API_KEY)
  2. OpenRouter — бесплатные модели (если есть OPENROUTER_API_KEY).
     Бесплатной Llama на OpenRouter сейчас нет, поэтому по умолчанию Gemma 4 от Google.

Модели можно поменять переменными GROQ_MODEL и OPENROUTER_MODELS (через запятую) — без правки кода.
Если ни один не ответил — вернём None, и сайт покажет ответ по базе знаний.
"""
import os
import time

import httpx

TIMEOUT = 20

GROQ_MODEL = os.environ.get("GROQ_MODEL", "")
# Модели у Groq появляются и пропадают. Если GROQ_MODEL не задан, берём первую доступную из списка,
# предпочитая Llama; список моделей аккаунта спрашиваем у Groq один раз и запоминаем.
GROQ_PREFER = [
    "meta-llama/llama-4-maverick-17b-128e-instruct",
    "meta-llama/llama-4-scout-17b-16e-instruct",
    "llama-3.3-70b-versatile",
    "llama-3.1-8b-instant",
    # Llama нет — берём самую сильную открытую модель из доступных
    "openai/gpt-oss-120b",
    "qwen/qwen3-32b",
    "openai/gpt-oss-20b",
]
_groq_model = {"id": None}


async def _pick_groq_model(client, key):
    if GROQ_MODEL:
        return GROQ_MODEL
    if _groq_model["id"]:
        return _groq_model["id"]
    r = await client.get("https://api.groq.com/openai/v1/models", headers={"Authorization": f"Bearer {key}"})
    r.raise_for_status()
    ids = [m.get("id", "") for m in r.json().get("data", []) if m.get("active", True)]
    skip = ("guard", "whisper", "tts", "playai", "orpheus", "allam", "compound")
    chat = [i for i in ids if not any(x in i.lower() for x in skip)]
    pick = next((m for m in GROQ_PREFER if m in chat), None) \
        or next((i for i in chat if "llama" in i.lower()), None) \
        or (chat[0] if chat else None)
    if not pick:
        raise RuntimeError("у аккаунта Groq нет подходящих моделей")
    print("[groq] доступно:", ", ".join(chat), "| выбрана:", pick)
    _groq_model["id"] = pick
    return pick
OPENROUTER_MODELS = [m.strip() for m in os.environ.get(
    "OPENROUTER_MODELS",
    "google/gemma-4-31b-it:free,z-ai/glm-5.3:free,google/gemma-4-26b-a4b-it:free",
).split(",") if m.strip()]


def _body(model, messages, max_tokens=900):
    body = {"model": model, "messages": messages, "max_tokens": max_tokens, "temperature": 0.4}
    m = model.lower()
    # «Думающие» модели тратят токены на рассуждения — просим думать коротко, чтобы ответ не обрезался
    if "gpt-oss" in m:
        body["reasoning_effort"] = "low"
    elif "qwen3" in m:
        body["reasoning_effort"] = "none"
    return body


async def _openai_style(client, url, key, model, messages, extra_headers=None, max_tokens=900):
    r = await client.post(
        url,
        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json", **(extra_headers or {})},
        json=_body(model, messages, max_tokens),
    )
    if r.status_code != 200:
        raise RuntimeError(f"{r.status_code} {r.text[:200]}")
    text = (r.json().get("choices") or [{}])[0].get("message", {}).get("content") or ""
    if not text.strip():
        raise RuntimeError("пустой ответ")
    return text.strip()


# У бесплатного Groq у каждой модели свой дневной лимит (сейчас 100 запросов в день на модель).
# Кончился у одной — переходим на следующую и запоминаем, чтобы не стучаться в закрытую дверь.
GROQ_BACKUP = ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "openai/gpt-oss-20b"]
_exhausted: dict[str, float] = {}


def _usable(model: str) -> bool:
    return time.time() >= _exhausted.get(model, 0)


def _mark(model: str, err: Exception):
    msg = str(err)
    if "429" in msg:
        # дневной лимит — отдыхаем час, минутный — минуту
        _exhausted[model] = time.time() + (3600 if "per day" in msg else 60)


async def _groq_chain(client, key, first: list[str], messages: list[dict], max_tokens: int):
    url = "https://api.groq.com/openai/v1/chat/completions"
    order = []
    for m in first:
        if m and m not in order:
            order.append(m)
    for model in order:
        if not _usable(model):
            continue
        try:
            text = await _openai_style(client, url, key, model, messages, max_tokens=max_tokens)
            return text, model
        except Exception as e:
            _mark(model, e)
            print("[groq]", model, repr(e)[:300])
    return None, None



async def generate(messages: list[dict]) -> dict | None:
    """→ {"text", "provider", "model"} или None."""
    groq_key = os.environ.get("GROQ_API_KEY")
    or_key = os.environ.get("OPENROUTER_API_KEY")
    async with httpx.AsyncClient(timeout=TIMEOUT) as client:
        if groq_key:
            try:
                main = await _pick_groq_model(client, groq_key)
            except Exception as e:
                print("[groq]", repr(e))
                main = None
            text, model = await _groq_chain(client, groq_key, [main, *GROQ_BACKUP], messages, 900)
            if text:
                return {"text": text, "provider": "groq", "model": model}
        if or_key:
            for model in OPENROUTER_MODELS:
                try:
                    text = await _openai_style(
                        client, "https://openrouter.ai/api/v1/chat/completions", or_key, model, messages,
                        {"HTTP-Referer": "https://bookify-dls.vercel.app", "X-Title": "Bookify"},
                    )
                    return {"text": text, "provider": "openrouter", "model": model}
                except Exception as e:
                    print("[openrouter]", model, repr(e))
    return None


# Служебные задачи (превратить просьбу в слова для поиска): сначала Qwen, потом основная модель;
# маленькая gpt-oss-20b путается и зацикливается, она — последний вариант.
GROQ_LIGHT_MODEL = os.environ.get("GROQ_LIGHT_MODEL", "openai/gpt-oss-20b")
QUICK_MODEL = os.environ.get("GROQ_QUICK_MODEL", "qwen/qwen3.8-27b")


async def quick(messages: list[dict], max_tokens: int = 400) -> str | None:
    """Служебный запрос. Сначала средняя модель (Qwen), чтобы не тратить лимит основной."""
    groq_key = os.environ.get("GROQ_API_KEY")
    if not groq_key:
        return None
    async with httpx.AsyncClient(timeout=10) as client:
        text, _ = await _groq_chain(client, groq_key, [QUICK_MODEL, "openai/gpt-oss-120b", GROQ_LIGHT_MODEL], messages, max_tokens)
        return text


def configured() -> list[str]:
    return [name for name, env in (("groq", "GROQ_API_KEY"), ("openrouter", "OPENROUTER_API_KEY")) if os.environ.get(env)]
