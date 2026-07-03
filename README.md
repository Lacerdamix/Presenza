# Presenza

App para anfitriões de eventos gerenciarem lista de convidados com confirmação de presença e verificação facial — ver [docs/presenza-design.md](docs/presenza-design.md).

## Backend (dev)

1. `python3.13 -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt`
2. `docker compose up -d` (Postgres on 5433 — **required before running tests**)
3. `cp .env.example .env`
4. `python manage.py migrate`
5. `python manage.py test`

## Ops gotchas

- The Postgres container (`docker compose up -d`) must be up before running tests or the dev server.
- Real facial detection needs `brew install cmake && pip install face_recognition` — deliberately excluded from `requirements.txt`. Without it, `/register/` returns 503 instead of crashing.
- Production must set `DEBUG=0`, a real `SECRET_KEY`, `ALLOWED_HOSTS`, and `DATABASE_URL`.
