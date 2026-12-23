# finance-tracker

A personal web app for one person (the owner) to track their **net worth** month by month and their
**income and expenses**, in several currencies, with all totals in CHF (ECB exchange rates).

Design: [`docs/superpowers/specs/2026-12-19-finance-tracker-design.md`](docs/superpowers/specs/2026-12-19-finance-tracker-design.md).
Status: net worth, income and expenses are done; not released yet. CSV import comes later.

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

To change the password, replace the hash and run `docker compose up -d` (a `restart` would keep the old hash).
That also ends every open session.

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

| Env | URL | Deploys from | Data |
|-----|-----|--------------|------|
| prod | https://finance.example.ch | a published release | real |
| staging | https://staging.finance.example.ch (basic auth) | by hand: *Actions → Deploy → staging* | synthetic only, never a prod copy |
| local | http://localhost:5173 | your working copy | dev data (`db/dev-data`) |

`finance.example.ch` is a placeholder until the DNS records exist: replace it everywhere (`git grep -l finance.example.ch`).
Staging runs only when needed; stop it with `docker compose down` in its folder (the data volume is kept).

## Server setup (once)

The app runs on the existing servers (`prd-proxy-01` with Nginx Proxy Manager, `prd-apps-01` with rootless Docker),
set up as in project-standards [13](https://github.com/LuuckA21/project-standards/blob/main/13-new-server.md). The
generic steps are in [05 → Once per app](https://github.com/LuuckA21/project-standards/blob/main/05-deploy-environments.md);
this app's values:

| | prod | staging |
|---|---|---|
| Folder on `prd-apps-01` | `/srv/apps/finance-tracker` | `/srv/apps/finance-tracker-staging` |
| Private IP : `APP_PORT` | `10.0.0.3:8084` | `10.0.0.3:8085` |
| Domain | `finance.example.ch` | `staging.finance.example.ch` + NPM Access List |
| Files | `deploy/docker-compose.yml`, `deploy/.env.example` → `.env`; `deploy.sh` from project-standards `templates/server/` | same, own passwords |
| Backups | `/etc/backup/finance-tracker.env`, see [Backup & restore](#backup--restore) | none (synthetic data) |

Checklist, in order (the owner; Claude never touches the servers):

- [ ] DNS: `A` records for `finance.example.ch` and `staging.finance.example.ch` → the proxy's public IP.
- [ ] Bitwarden: owner password (prod and staging differ), both `POSTGRES_PASSWORD`s (`openssl rand -hex 32`), the
  staging basic-auth user, the restic password, the Swiss Backup keys, the deploy key.
- [ ] Deploy key for this project ([13 → New project: add its deploy key](https://github.com/LuuckA21/project-standards/blob/main/13-new-server.md)):
  its public line in `jump`'s (proxy) and `appsvc`'s (app server) `authorized_keys`.
- [ ] GitHub (*Settings → Secrets and variables → Actions*): secrets `DEPLOY_SSH_KEY`, `DEPLOY_KNOWN_HOSTS`; variables
  `DEPLOY_JUMP_HOST`, `DEPLOY_HOST` (`10.0.0.3`), `DEPLOY_SSH_PORT`.
- [ ] App server: `docker login ghcr.io` as `appsvc` (token with only `read:packages`), if not done for another app yet.
- [ ] App server: both folders with `docker-compose.yml`, `deploy.sh` and `.env` (05 → Once per app, steps 2–3);
  fill in `.env`, the password hash in single quotes ([The owner login](#the-owner-login)).
- [ ] Nginx Proxy Manager: proxy host `finance.example.ch` → `http://10.0.0.3:8084`, Let's Encrypt, Force SSL,
  HTTP/2, HSTS, *Block Common Exploits*, and this *Advanced* snippet:

  ```nginx
  # Rate limit the login only (03); zone app_auth in http_top.conf. /auth/me must not be limited: the SPA calls it on every load.
  location = /api/v1/auth/login {
      limit_req zone=app_auth burst=10 nodelay;
      limit_req_status 429;
      include conf.d/include/proxy.conf;
  }
  ```

  Then check that the limit works and browsing doesn't hit it:

  ```bash
  for i in $(seq 25); do curl -s -o /dev/null -w '%{http_code}\n' -X POST https://finance.example.ch/api/v1/auth/login; done | sort | uniq -c
  ```

  Expected: some `429` (the others `403`: no CSRF token). Reloading the app many times never gives a `429`.
- [ ] Nginx Proxy Manager: proxy host `staging.finance.example.ch` → `http://10.0.0.3:8085`, same settings but **no**
  *Advanced* snippet, with an Access List (basic auth) under *Details*. (A `location` in *Advanced* would not inherit
  the Access List, so the staging login would be public.)
- [ ] Backups, before the first release: [Backup & restore → Setup](#setup), first part (env, `restic init`,
  `backup.sh`, healthchecks.io check).
- [ ] First release (see below); check the site, log in, reload: still logged in.
- [ ] Right after the first release, before entering real data: [Setup](#setup), second part (first backup by
  hand, cron, restore test); write the date and RTO in [Backup & restore](#backup--restore).
- [ ] Staging: *Actions → Deploy → staging* once; deploy a deliberately broken image there once to see the automatic
  rollback.
- [ ] Uptime check on `https://finance.example.ch/actuator/health`; this app in project-standards `apps/README.md`
  (index and ports 8084/8085).
- [ ] `docs/privacy.md`: the DPA dates.

## Deploy & rollback

- **Release** (production): in the PR, bump the version (`cd backend && ./mvnw versions:set -DnewVersion=X.Y.Z
  -DgenerateBackupPoms=false`) and add the `## [X.Y.Z] - YYYY-MM-DD` section to `CHANGELOG.md`. On merge,
  `release.yml` builds `ghcr.io/sidussoftware/finance-tracker:vX.Y.Z` and a draft release. Publishing the draft as
  *Latest* runs `deploy.yml`, which deploys that image to production through the proxy (jump host) and the server's
  `deploy.sh`.
- **Staging**: *Actions → Deploy → Run workflow → staging* on any branch builds `…:<commit sha>` and deploys it.
- **Automatic rollback**: if the new container is not healthy within 180 s, `deploy.sh` puts the previous tag back
  and the workflow fails.
- **Manual rollback**, on the app server as `appsvc` (from opsadmin: `sudo machinectl shell appsvc@`):

  ```bash
  cd /srv/apps/finance-tracker
  tail .deploy-history        # deployed tags, newest last
  ./deploy.sh v0.1.0          # the tag to go back to
  ```

- A rollback changes the image, never the database schema. So every migration must also work with the previous
  release (backwards-compatible, project-standards 08): add columns and tables, never drop or rename in the same
  release that stops using them.

## Backup & restore

- **What**: the production database, every night (`pg_dump` through the `db` container). No files: the app stores
  none. Staging has no backups (synthetic data).
- **Where**: Swiss Backup (Infomaniak, S3), restic repository `my-backups/finance-tracker`, encrypted with the restic
  password (in Bitwarden and in `/etc/backup/finance-tracker.restic-password`).
- **Retention**: 7 daily, 4 weekly, 12 monthly snapshots (12 months, [privacy](docs/privacy.md)).
- **Monitoring**: a healthchecks.io check (`BACKUP_HEALTHCHECK_URL`) alerts when a backup fails or doesn't run;
  details in `journalctl -t finance-tracker-backup --since yesterday` (as opsadmin), which ends with `Backup OK`.

Last restore test: <date, on the server> · RTO: <minutes> (local drill of this runbook: 2026-12-20)

### Setup

Follow [01 → Once per app](https://github.com/LuuckA21/project-standards/blob/main/01-backup.md#once-per-app) with
these values:

Before the first release:

- `/etc/backup/finance-tracker.env` from [`deploy/backup.env.example`](deploy/backup.env.example) (`chmod 600`),
  the restic password in `/etc/backup/finance-tracker.restic-password`.
- `restic init`, then `backup.sh` from project-standards `templates/server/` into `/srv/apps/finance-tracker/`.
- A healthchecks.io check (daily, grace 1 hour); its ping URL in `BACKUP_HEALTHCHECK_URL`.

Right after the first release (the `db` container must be running), before entering real data:

- First backup by hand: `/srv/apps/finance-tracker/backup.sh /etc/backup/finance-tracker.env` → last line
  `Backup OK`; `restic snapshots` shows one snapshot with tag `db`.
- `/etc/cron.d/finance-tracker-backup` (ten minutes after Kutt's 03:17 / 04:43):

  ```cron
  27 3 * * *  appsvc  /srv/apps/finance-tracker/backup.sh /etc/backup/finance-tracker.env 2>&1 | systemd-cat -t finance-tracker-backup
  53 4 * * 0  appsvc  bash -c 'set -a; . /etc/backup/finance-tracker.env; restic check --read-data-subset=5\%' 2>&1 | systemd-cat -t finance-tracker-backup
  ```

- Restore once with the runbook below (scratch copy, then *Test only*), and write the date and the measured RTO above.

### Restore runbook

On the app server as `appsvc`. Always into a scratch database first, never straight over production:

```bash
set -a; . /etc/backup/finance-tracker.env; set +a
set -o pipefail                        # a failed download must fail the restore, not look like success
cd /srv/apps/finance-tracker
restic snapshots                       # pick a snapshot, or use "latest"

docker compose exec -T db sh -c 'createdb -U "$POSTGRES_USER" finance_restore'
restic dump latest /postgres.sql --tag db \
  | docker compose exec -T db sh -c 'psql -q -U "$POSTGRES_USER" -v ON_ERROR_STOP=1 finance_restore'
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" finance_restore -c "select count(*) from positions;"'
```

If any command printed an error, stop here: production is untouched. Drop the scratch copy (below) before trying
again. Otherwise the count must match what the app shows.

**Test only** (the monthly restore test): drop the scratch copy, it holds real data.

```bash
docker compose exec -T db sh -c 'dropdb -U "$POSTGRES_USER" finance_restore'
```

**Restore for real**: put the checked scratch copy in place of production, and keep production as
`finance_before_restore` to compare what changed since the backup (05 → Incidents):

```bash
docker compose stop app
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d postgres -v ON_ERROR_STOP=1 \
  -c "ALTER DATABASE $POSTGRES_DB RENAME TO finance_before_restore" \
  -c "ALTER DATABASE finance_restore RENAME TO $POSTGRES_DB"'
docker compose start app
```

Check the app. Only when nothing more is needed from it, drop the old copy:
`docker compose exec -T db sh -c 'dropdb -U "$POSTGRES_USER" finance_before_restore'`.

## Standards

This project follows [project-standards](https://github.com/LuuckA21/project-standards).
