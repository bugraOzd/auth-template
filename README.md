# AuthTemplate

A secure-by-default authentication and authorization template. Set your database, mail and OAuth keys, run one command, and get a working NestJS API and Angular app.

> Status: in development. Phases 0 and 1 are built: the API has registration, login, refresh, logout and `GET /api/auth/me`. The web app has no auth pages yet, and there is no email verification, password reset, social login or role check. See `SPEC.md` for the phase plan. Sections marked (planned) are not built yet.

## Why

Almost every project needs the same things: sign-up, login, email verification, password reset, social login and roles. AuthTemplate is a reference implementation of these built from proven libraries (argon2, Passport, Prisma), with the security decisions written down and tested. It is not a new auth library and not a replacement for a managed identity provider.

## Features

Built, with e2e tests:

- Registration and login with email and password
- httpOnly cookie sessions with refresh-token rotation and reuse detection
- Authentication required on every route that does not opt out
- Rate limiting, secure headers, CORS for one origin, CSRF header check, input validation
- Audit rows for login success, login failure and refresh-token reuse

Planned:

- Email verification and password reset
- Google and GitHub login (enabled only when keys are set)
- Role-based access control with permissions
- Audit rows for password and role changes
- Angular app: auth pages, profile, admin pages
- CLI scaffolding: `npx create-auth-template my-app`

## Quick start

Needs Docker with Compose. The values in `.env.example` work for local development as they are.

```bash
git clone <your-copy> my-app && cd my-app
cp .env.example .env      # set values, see table below
docker compose up
```

In a second terminal, create the database tables. Run this again whenever a migration is added:

```bash
docker compose exec api pnpm run db:deploy
```

Then open the web app at http://localhost:4200 and the mail catcher at http://localhost:8025. The API answers at http://localhost:3000/api/health.

For live reload, install Node.js and pnpm, then run `pnpm dev`. After `pnpm install` and `pnpm db:generate` (creates the Prisma client), `pnpm lint`, `pnpm typecheck` and `pnpm build` also work outside Docker. If the pnpm on your machine fails to switch to the pinned version, use `npx pnpm@12.30.1` instead of `pnpm`.

## Configuration

All variables are validated at startup. Those for features that are not built yet are checked but have no effect.

| Variable | Purpose |
|---|---|
| `NODE_ENV` | `development`, `test` or `production`. Defaults to `production`, so the strict checks apply if it is forgotten |
| `PORT` | API port, default `3000` |
| `WEB_ORIGIN` | Origin of the web app, the only one CORS allows. Required in production, defaults to `http://localhost:4200` elsewhere |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Local Postgres container |
| `DATABASE_URL` | PostgreSQL connection string. Docker Compose builds its own from `POSTGRES_*` |
| `JWT_ACCESS_SECRET` | Signs access tokens (random value, at least 32 characters) |
| `COOKIE_SECURE` | Defaults to `true`. The API refuses `false` in production |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Mail delivery |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional Google login |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Optional GitHub login |
| `REQUIRE_EMAIL_VERIFICATION` | Will block login until the email is verified (phase 2). **It has no effect yet** |
| `SEED_ADMIN_EMAIL` | First admin account |

The API refuses to start in production if a required secret is missing or still a placeholder.

## API

State-changing requests need an `X-Requested-With` header with any value.

| Route | Success | Notes |
|---|---|---|
| `POST /api/auth/register` | 202 | Body: `email`, `password`, `displayName`. Does not log in. Same answer for a taken email |
| `POST /api/auth/login` | 200 | Body: `email`, `password`. Sets both cookies and returns the user |
| `POST /api/auth/refresh` | 204 | Replaces both cookies |
| `POST /api/auth/logout` | 204 | Clears both cookies and revokes the session, also with an expired access token |
| `GET /api/auth/me` | 200 | The logged-in user |
| `GET /api/health` | 200 | Liveness only |

Login and register each allow 10 requests per minute per IP, every other route except health 100.

## Database changes

Edit `apps/api/prisma/schema.prisma`, then create and apply a migration with `pnpm db:migrate --name <change>`. It uses `DATABASE_URL` from the environment or from `.env`. `pnpm db:deploy` applies existing migrations without creating new ones.

## Design decisions

- **Sessions:** 15-minute access token and a rotating refresh token in httpOnly cookies. JavaScript never sees a token. Reusing an old refresh token revokes the whole token family. After logout, a copied access token stays valid until it expires.
- **Passwords:** argon2id (64 MiB, 3 passes, 4 lanes), 10 to 128 characters, a small common-password list, no composition rules.
- **No account enumeration:** login and register respond the same for known and unknown emails and do the same hashing work. One gap is open until phase 2: registering an email and then logging in shows whether it was free.
- **Authorization:** deny by default; public routes opt out explicitly.

Undecided points and their current defaults are in `docs/OPEN_QUESTIONS.md`. Details and the threat model will live in `docs/SECURITY.md`.

## What this is not

No MFA, passkeys, SAML or multi-tenancy yet. If you need those today, consider Keycloak, Ory, Auth0 or Clerk.

## Project layout

```
apps/api       NestJS API
apps/web       Angular app
packages/cli   create-auth-template (planned)
docs/          open questions; guides and security notes (planned)
```

## Tests

```bash
pnpm test        # unit
docker compose --profile test up --detach --wait postgres-test
pnpm test:e2e    # API over HTTP against a real Postgres
```

Each e2e run creates its own database, applies the migrations and drops the database at the end. It does not touch the development database. Set `TEST_DATABASE_URL` to use another server; that user must be allowed to create databases.

## Pull request reviews

`.github/workflows/pr-review.yml` lets Claude review each pull request when it opens or leaves draft. It checks the change against the security rules in `CLAUDE.md` and against `SPEC.md`, and posts comments. It cannot approve, block or push, and it does not run the code. It can miss problems, so it does not replace the tests or a human review.

It is off until you add a repository secret named `CLAUDE_CODE_OAUTH_TOKEN`. Create the token with `claude setup-token`; reviews then count toward that Claude subscription. Later pushes are not reviewed again. Close and reopen the pull request to get a new review. Delete the workflow file if you do not want this.

## Versions

Exact versions of all packages are pinned in `package.json` files and `pnpm-lock.yaml`.

| Component | Version |
|---|---|
| Node.js | 26 (LTS) in Docker and CI; `^22.22.3` and `^24.15.0` are allowed by `engines` but not covered by CI |
| pnpm | 12.30.1 |
| NestJS | 12.7.6 |
| Angular | 22.3.4 |
| TypeScript | 6.0.3 (Angular 22 does not support 7 yet) |
| Prisma (CLI, client, pg adapter) | 7.10.1 |
| argon2 | 0.45.3 |
| jose | 6.3.1 |
| @nestjs/throttler | 6.8.0 |
| helmet | 9.0.0 |
| cookie-parser | 1.4.7 |
| zod | 4.6.7 |
| Vitest | 5.1.2 |
| PostgreSQL | 18 |
| Mailpit | 1.35 |

## How this was built

This project was developed with Claude (Anthropic). I designed the product and wrote the security decisions into a spec together with Claude in chat, then implemented it phase by phase with Claude Code, each phase gated by a definition of done and tests. I reviewed the code and made the final decisions. Commits do not carry AI co-author trailers; this section is the disclosure.

## License

MIT
