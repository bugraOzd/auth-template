# Deployment

The repository has production images and an example for one server. CI builds the images, starts them and runs the browser tests against the web image. The author has not run them on a public server.

```
browser ── https ──> your TLS proxy ── http ──> web (nginx) ── /api ──> api ──> PostgreSQL
                                                                         └────> mail server
```

| Image            | Content                                                                  |
| ---------------- | ------------------------------------------------------------------------ |
| `web-production` | nginx with the built web app. Passes `/api` on, so both share one origin |
| `api-production` | The built API without development dependencies                           |
| `migrate`        | Prisma CLI, migrations and seed. Runs once per deployment and stops      |

All of them run without root. `compose.yaml` and the images `api` and `web` are for development only.

You need a PostgreSQL database with backups, a mail server with TLS, and something that ends TLS: a reverse proxy such as Caddy, nginx or Traefik, or a load balancer.

## 1. Configure

Create `.env.production`. Git ignores it. The README describes all variables.

```ini
WEB_ORIGIN=https://app.example.com
DATABASE_URL=postgresql://user:password@db.example.com:5432/app
JWT_ACCESS_SECRET=
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
MAIL_FROM=no-reply@example.com
SEED_ADMIN_EMAIL=you@example.com
```

- `openssl rand -hex 32` creates a value for `JWT_ACCESS_SECRET`. Changing it later invalidates all access tokens. The web app gets new ones by itself.
- Compose replaces `$` in this file. Put a value that contains one in single quotes.
- If the database is on another machine, ask for TLS in `DATABASE_URL`. The API does not check this.

The API refuses to start with a placeholder, without https in `WEB_ORIGIN`, or with `COOKIE_SECURE=false`.

## 2. Start

```bash
docker compose -f compose.production.yaml build
docker compose -f compose.production.yaml run --rm migrate
docker compose -f compose.production.yaml up --detach --wait
```

The web app now listens on `127.0.0.1:8080` (`WEB_PORT` in the shell changes the port). Point your TLS proxy there. With Caddy, this is the whole configuration:

```
app.example.com {
  reverse_proxy 127.0.0.1:8080
}
```

Then open the site, choose "Forgot your password?" and enter the address of `SEED_ADMIN_EMAIL` to set the password of the first admin.

## 3. Check the client addresses

Rate limits and the audit log use the IP of the client. Behind proxies, the API learns it from `X-Forwarded-For`, and has to know how many proxies add to that header: `TRUST_PROXY_HOPS`.

| Setup                                     | `TRUST_PROXY_HOPS`                    |
| ----------------------------------------- | ------------------------------------- |
| API reached directly                      | `0`, the default of the API           |
| TLS proxy, then `web`, then API           | `2`, set in `compose.production.yaml` |
| CDN, then TLS proxy, then `web`, then API | `3`                                   |

- **Too low:** all users share the address of a proxy, and with it one rate limit. Ten wrong logins by anyone block the login for everyone.
- **Too high:** clients can invent an address, and get around the limit.

To check, log in with a wrong password and look at the newest row of the audit log. It has to show your own public IP. Then send a request with an invented header, which must not show up:

```bash
curl https://app.example.com/api/auth/login -H 'X-Requested-With: test' -H 'X-Forwarded-For: 192.0.2.1' --json '{"email":"nobody@example.com","password":"wrong password"}'
```

The API and `web` must not be reachable around the proxies, because the header could then be invented again. `compose.production.yaml` publishes only `web`, and only on `127.0.0.1`.

## Updates

Run the three commands of step 2 again. `migrate` applies new migrations before the new version starts, so for a moment the old version runs with the new tables. If a migration removes something that the old version needs, split it over two deployments, or stop the API first. There are no migrations backwards: make a backup before.

## What is not covered

- **More than one API process.** Rate limits are counted in each process, so the real limit grows with their number.
- **Readiness.** `/api/health` says that the process is up, not that the database can be reached.
- **Monitoring and log collection.** Logs go to standard output as plain text. nginx logs addresses without their query, because the callback of a login contains a code. Check that your TLS proxy does the same.
- **Old rows.** Expired sessions and audit rows are never deleted. Audit rows contain IPs, which are personal data in many countries.
- **HSTS** is sent for all subdomains of the host, for one year. If a subdomain cannot use https, change it in `apps/web/nginx.conf.template` and `apps/api/src/app.setup.ts` first.
- **The API on its own domain.** It must be reachable under `/api` on `WEB_ORIGIN`.

The [open questions](OPEN_QUESTIONS.md) have the background, and [SECURITY.md](SECURITY.md) lists what is protected and how.
