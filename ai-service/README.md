# Bookify AI (FastAPI)

Бэкенд чат-помощника Bookify. Ищет ответ в базе знаний (`knowledge.md`) и каталоге (BM25 — это RAG без тяжёлых библиотек), собирает промпт и спрашивает модель в облаке (`llm.py`): сначала Groq (Llama), потом OpenRouter (бесплатные модели). Если модели недоступны — отвечает фактом из базы знаний.

## Запуск у себя
```
pip install -r requirements.txt uvicorn
uvicorn app:app --reload
```
Проверка: http://localhost:8000/health, документация: http://localhost:8000/docs

## Деплой
Отдельный проект Vercel, Root Directory — `ai-service`. Переменные (необязательно):
- `BOOKIFY_URL` — адрес сайта (по умолчанию https://bookify-dls.vercel.app)
- `ASSISTANT_NAME` — имя помощника
- `ALLOWED_ORIGINS` — с каких сайтов можно звать сервис, через запятую

- `GROQ_API_KEY` — ключ Groq (модель Llama, `GROQ_MODEL`, по умолчанию llama-3.3-70b-versatile)
- `OPENROUTER_API_KEY` — ключ OpenRouter (`OPENROUTER_MODELS` через запятую, по умолчанию бесплатная Gemma 4)

Без ключей сервис работает, но отвечает только фактами из базы знаний. После добавления ключа в Vercel нужен новый деплой.
Каталог сервис берёт из открытого API Bookify.

## Что менять
- Правила изменились → правь `knowledge.md` (раздел = `## Заголовок`).
- Как отвечает модель → промпт в `app.py`, функция `chat`.
