# Bookify AI (FastAPI)

Бэкенд чат-помощника Bookify. Ищет ответ в базе знаний (`knowledge.md`) и каталоге (BM25 — это RAG без тяжёлых библиотек), собирает промпт и отдаёт его сайту. Сама Llama-3.2-1B работает в браузере ученика через Transformers.js.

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

Секретов сервису не нужно: каталог он берёт из открытого API Bookify.

## Что менять
- Правила изменились → правь `knowledge.md` (раздел = `## Заголовок`).
- Как отвечает модель → промпт в `app.py`, функция `chat`.
