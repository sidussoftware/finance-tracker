# Privacy — finance-tracker

Inventory of personal data for this project (records of processing). Keep it current: update it in the
same PR that adds a field, a processor or a purpose. See project-standards 09-privacy-legal.md.

The app is used by one person, the owner, for their own finances. Nobody else has an account and no data
about other people is collected. There is therefore no public privacy policy, data export or account
deletion (design: *Privacy*).

Controller: the owner (private use)
Last reviewed: 2026-12-22

## Processing activities

| Purpose | Data categories | Data subjects | Legal basis | Retention |
|---------|-----------------|---------------|-------------|-----------|
| Login | owner username, password hash (in the server `.env`), session | Owner | Own use | Session: until logout, expiry or a password change |
| Net worth tracking | positions (name, type, currency), monthly values | Owner | Own use | Until the owner deletes them |
| Income and expenses | transactions (date, amount, currency, category, tags, note) | Owner | Own use | Until the owner deletes them |
| Security logs | IP address, user agent, timestamps | Owner | Security | 30 days |
| Backups | All of the above | Owner | Data safety | 12 months |

Staging holds synthetic data only, never a copy of production, and has no backups.

The daily ECB exchange-rate download sends no personal data.

## Data sources

| Source | What | How |
|--------|------|-----|
| European Central Bank | Euro foreign exchange reference rates (public data) | Daily HTTPS download from `www.ecb.europa.eu`; a plain GET, no account, no personal data sent. Not a processor. |

## Processors

| Processor | Purpose | Data location | Transfer basis | DPA |
|-----------|---------|---------------|----------------|-----|
| Hetzner Online GmbH | Hosting | Germany / Finland | EU: adequate | Signed in the console on <date> (owner, at server setup) |
| Infomaniak Network SA (Swiss Backup) | Encrypted backups (restic) | Switzerland | No transfer | Signed in the console on <date> (owner, at server setup) |
| Sentry (if enabled) | Error tracking, `send-default-pii: false` | EU region | Adequate | <link> |
| GitHub | Source code (no personal data) | USA | DPF | — |

## Technical and organizational measures

- HTTPS everywhere; encrypted backups (restic); secrets in Bitwarden
- Password stored only as a bcrypt hash; sessions in the database, `HttpOnly`/`Secure`/`SameSite=Lax` cookie; CSRF on
- Personal data deleted physically
- Log retention: Nginx 30 days, app logs 30 days

## Requests and incidents log

| Date | Type (access / erasure / breach / …) | Summary | Outcome / answered on |
|------|--------------------------------------|---------|-----------------------|
