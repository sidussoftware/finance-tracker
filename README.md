# finance-tracker

A personal web app for one person (the owner) to track their **net worth** month by month and their
**income and expenses**, in several currencies, with all totals in CHF (ECB exchange rates).

Design: [`docs/superpowers/specs/2026-12-19-finance-tracker-design.md`](docs/superpowers/specs/2026-12-19-finance-tracker-design.md).
Status: step 3 (login, navigation, ECB exchange rates, net worth). Go-live and income/expenses follow.

## Tech stack

- Runtime / framework: Java 25, Spring Boot 4 (Maven) in `backend/`; React + TypeScript + Vite in `frontend/`
- Database: PostgreSQL 17, schema by Flyway; sessions in the database (Spring Session JDBC)
- Hosting: one Docker image (Spring Boot serves the built SPA) on Hetzner, behind Nginx Proxy Manager

## Getting started

Tools once per machine: Docker, SDKMAN (Java), fnm or nvm (Node). See project-standards `10-local-development.md`.

```bash
sdk env install                 # Java from .sdkmanrc
fnm install                     # Node from .nvmrc
cp backend/.env.example backend/.env   # dev values; login owner / dev-password

# Terminal 1: backend (starts the PostgreSQL container too)
cd backend && ./mvnw spring-boot:run

# Terminal 2: frontend
cd frontend && npm ci && npm run dev     # → http://localhost:5173
```

### The owner login

There is no sign-up: the only account comes from `APP_OWNER_USERNAME` and `APP_OWNER_PASSWORD_HASH`
(the app does not start without them). Create the hash with:

```bash
echo "{bcrypt}$(htpasswd -bnBC 10 "" 'your-password' | tr -d ':\n')"
```

(`htpasswd` is in `apache2-utils`.) In the server's `.env`, read by Docker Compose, put the value in
single quotes, `APP_OWNER_PASSWORD_HASH='{bcrypt}$2y$10$...'`, otherwise Compose reads every `$` as a variable.

### ECB exchange rates

The app downloads the ECB reference rates at startup and every day at 17:00 Europe/Zurich, so the backend
(locally and on the server) needs outbound HTTPS to `www.ecb.europa.eu`. The first start loads the full history
since 1999 (about 220,000 rows, a few seconds); later runs only add the last 90 days. A failed download is
logged at ERROR and retried on the next run. Tests never download: `app.ecb.enabled` is false there.

## Scripts

| Command | What it does |
|---------|--------------|
| `cd backend && ./mvnw spring-boot:run` | Run the backend (and the dev database) |
| `cd backend && ./mvnw verify` | Format check, unit tests, integration tests (Testcontainers: needs Docker) |
| `cd backend && ./mvnw spotless:apply` | Format Java |
| `cd frontend && npm run dev` | Run the frontend on http://localhost:5173 (proxies `/api` to :8080) |
| `cd frontend && npm run lint && npm run typecheck && npm test && npm run build` | Frontend checks |
| `cd frontend && npm run format` | Format the frontend |
| `docker compose -f backend/compose.yaml down -v` | Reset the dev database |

## Environments

| Env | URL | Deploys from |
|-----|-----|--------------|
| prod | not deployed yet (step 4 of the design) | release |

## Deploy & rollback

Not set up yet: step 4 of the design (project-standards 05).

## Backup & restore

Not set up yet: step 4 of the design, before any real data (project-standards 01).

## Standards

This project follows [project-standards](https://github.com/LuuckA21/project-standards).
