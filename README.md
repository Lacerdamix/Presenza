# Presenza

App para anfitriões de eventos gerenciarem lista de convidados com confirmação de presença e verificação facial — ver [docs/presenza-design.md](docs/presenza-design.md).

## Backend (dev)

1. `python3.13 -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt`
2. `docker compose up -d` (Postgres on 5433 — **required before running tests**)
3. `cp .env.example .env`
4. `python manage.py migrate`
5. `python manage.py test`

## Frontend (web/)

1. `cd web && npm install`
2. `npm run dev` — dev server (Vite) with `/api` and `/media` proxied to the Django backend on :8000
3. `npm test` — unit/component suite (Vitest)
4. `npm run build` — production build, output in `web/dist/`

## Serve prod build

1. `cd web && npm run build` (produces `web/dist/index.html` + hashed assets)
2. Django serves it directly: WhiteNoise serves the hashed assets and `SpaView` (a catch-all route registered after `admin/` and `api/`) returns `web/dist/index.html` for any other non-API route.
3. `python manage.py collectstatic` — collects Django's own static files (admin, DRF) with hashed/compressed names for production.

## Ops gotchas

- The Postgres container (`docker compose up -d`) must be up before running tests or the dev server.
- Real facial detection needs `brew install cmake && pip install face_recognition` — deliberately excluded from `requirements.txt`. Without it, `/register/` returns 503 instead of crashing.
- Production must set `DEBUG=0`, a real `SECRET_KEY`, `ALLOWED_HOSTS`, and `DATABASE_URL`.
- The SPA build (`web/dist/`) isn't committed (gitignored) — build it as part of the deploy step, before starting Django.
