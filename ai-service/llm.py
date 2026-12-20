"""
Где думает модель: бесплатные облачные API. Пробуем по очереди, первый ответивший — победил.

  1. Groq — Llama (если в Vercel есть GROQ_API_KEY)
  2. OpenRouter — бесплатные модели (если есть OPENROUTER_API_KEY).
     Бесплатной Llama на OpenRouter сейчас нет, поэтому по умолчанию Gemma 4 от Google.

Модели можно поменять переменными GROQ_MODEL и OPENROUTER_MODELS (через запятую) — без правки кода.
Если ни один не ответил — вернём None, и сайт покажет ответ по базе знаний.
"""
import os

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


async def generate(messages: list[dict]) -> dict | None:
    """→ {"text", "provider", "model"} или None."""
    groq_key = os.environ.get("GROQ_API_KEY")
    or_key = os.environ.get("OPENROUTER_API_KEY")
    async with httpx.AsyncClient(timeout=TIMEOUT) as client:
        if groq_key:
            try:
                model = await _pick_groq_model(client, groq_key)
                text = await _openai_style(client, "https://api.groq.com/openai/v1/chat/completions", groq_key, model, messages)
                return {"text": text, "provider": "groq", "model": model}
            except Exception as e:
                _groq_model["id"] = None  # в следующий раз выберем заново
                print("[groq]", repr(e))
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


# Служебные задачи (превратить просьбу в слова для поиска) решает та же сильная модель:
# маленькая gpt-oss-20b путается и зацикливается. Она — запасной вариант, у неё свой дневной лимит.
GROQ_LIGHT_MODEL = os.environ.get("GROQ_LIGHT_MODEL", "openai/gpt-oss-20b")


async def quick(messages: list[dict], max_tokens: int = 400) -> str | None:
    groq_key = os.environ.get("GROQ_API_KEY")
    if not groq_key:
        return None
    url = "https://api.groq.com/openai/v1/chat/completions"
    async with httpx.AsyncClient(timeout=10) as client:
        try:
            models = [await _pick_groq_model(client, groq_key)]
        except Exception as e:
            print("[quick]", repr(e))
            models = []
        if GROQ_LIGHT_MODEL not in models:
            models.append(GROQ_LIGHT_MODEL)
        for model in models:
            try:
                return await _openai_style(client, url, groq_key, model, messages, max_tokens=max_tokens)
            except Exception as e:
                print("[quick]", model, repr(e))
    return None


def configured() -> list[str]:
    return [name for name, env in (("groq", "GROQ_API_KEY"), ("openrouter", "OPENROUTER_API_KEY")) if os.environ.get(env)]
