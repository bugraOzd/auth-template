# AuthTemplate

A secure-by-default authentication and authorization template. Set your database, mail and OAuth keys, run one command, and get a working NestJS API and Angular app.

> Status: in development. Phase 0 (skeleton) is built: both apps start, configuration is validated and `GET /health` works. **There is no authentication yet.** See `SPEC.md` for the phase plan. Sections marked (planned) are not built yet.

## Why

Almost every project needs the same things: sign-up, login, email verification, password reset, social login and roles. AuthTemplate is a reference implementation of these built from proven libraries (argon2, Passport, Prisma), with the security decisions written down and tested. It is not a new auth library and not a replacement for a managed identity provider.

## Features (planned)

Only the Docker Compose setup exists today.

- Email and password with verification and password reset
- Google and GitHub login (enabled only when keys are set)
- Role-based access control with permissions
- httpOnly cookie sessions with refresh-token rotation and reuse detection
- Rate limiting, secure headers, input validation, audit log
- Angular app: auth pages, profile, admin pages
- Docker Compose with Postgres and a local mail catcher (Mailpit)
- CLI scaffolding: `npx create-auth-template my-app`

## Quick start

Needs Docker with Compose. The values in `.env.example` work for local development as they are.

```bash
git clone <your-copy> my-app && cd my-app
cp .env.example .env      # set values, see table below
docker compose up
```

Then open the web app at http://localhost:4200 and the mail catcher at http://localhost:8025. The API answers at http://localhost:3000/health.

For live reload, install Node.js and pnpm, then run `pnpm dev`. After `pnpm install`, `pnpm lint`, `pnpm typecheck` and `pnpm build` also work outside Docker.

## Configuration

All variables are validated at startup. Those for features that are not built yet are checked but have no effect.

| Variable | Purpose |
|---|---|
| `NODE_ENV` | `development`, `test` or `production`. Defaults to `production`, so the strict checks apply if it is forgotten |
| `PORT` | API port, default `3000` |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Local Postgres container |
| `DATABASE_URL` | PostgreSQL connection string. Docker Compose builds its own from `POSTGRES_*` |
| `JWT_ACCESS_SECRET` | Signs access tokens (random value, at least 32 characters) |
| `COOKIE_SECURE` | Defaults to `true`. The API refuses `false` in production |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Mail delivery |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional Google login |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Optional GitHub login |
| `REQUIRE_EMAIL_VERIFICATION` | Block login until the email is verified |
| `SEED_ADMIN_EMAIL` | First admin account |

The API refuses to start in production if a required secret is missing or still a placeholder.

## Design decisions

These are the decisions for the authentication phases. They are not implemented yet.

- **Sessions:** 15-minute access token and a rotating refresh token in httpOnly cookies. JavaScript never sees a token. Reusing an old refresh token revokes the whole token family.
- **Passwords:** argon2id, minimum length policy, no composition rules.
- **No account enumeration:** login, register and reset respond the same for known and unknown emails.
- **Authorization:** deny by default; public routes opt out explicitly.

Details and the threat model will live in `docs/SECURITY.md`.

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
pnpm test:e2e    # API over HTTP (real Postgres from phase 1)
```

## Versions

Exact versions of all packages are pinned in `package.json` files and `pnpm-lock.yaml`.

| Component | Version |
|---|---|
| Node.js | 26 (LTS) in Docker and CI; `^22.22.3` and `^24.15.0` are allowed by `engines` but not covered by CI |
| pnpm | 12.30.1 |
| NestJS | 12.7.6 |
| Angular | 22.3.4 |
| TypeScript | 6.0.3 (Angular 22 does not support 7 yet) |
| zod | 4.6.7 |
| Vitest | 5.1.2 |
| PostgreSQL | 18 |
| Mailpit | 1.35 |

## How this was built

This project was developed with Claude (Anthropic). I designed the product and wrote the security decisions into a spec together with Claude in chat, then implemented it phase by phase with Claude Code, each phase gated by a definition of done and tests. I reviewed the code and made the final decisions. Commits do not carry AI co-author trailers; this section is the disclosure.

## License

MIT
