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

GROQ_MODEL = os.environ.get("GROQ_MODEL", "llama-3.3-70b-versatile")
OPENROUTER_MODELS = [m.strip() for m in os.environ.get(
    "OPENROUTER_MODELS",
    "google/gemma-4-31b-it:free,z-ai/glm-5.3:free,google/gemma-4-26b-a4b-it:free",
).split(",") if m.strip()]


async def _openai_style(client, url, key, model, messages, extra_headers=None):
    r = await client.post(
        url,
        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json", **(extra_headers or {})},
        json={"model": model, "messages": messages, "max_tokens": 300, "temperature": 0.4},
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
                text = await _openai_style(client, "https://api.groq.com/openai/v1/chat/completions", groq_key, GROQ_MODEL, messages)
                return {"text": text, "provider": "groq", "model": GROQ_MODEL}
            except Exception as e:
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


def configured() -> list[str]:
    return [name for name, env in (("groq", "GROQ_API_KEY"), ("openrouter", "OPENROUTER_API_KEY")) if os.environ.get(env)]
