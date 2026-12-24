# AuthTemplate

A secure-by-default authentication and authorization template. Set your database, mail and OAuth keys, run one command, and get a working NestJS API and Angular app.

> Status: in development. See `SPEC.md` for the phase plan. Sections marked (planned) are not built yet.

## Why

Almost every project needs the same things: sign-up, login, email verification, password reset, social login and roles. AuthTemplate is a reference implementation of these built from proven libraries (argon2, Passport, Prisma), with the security decisions written down and tested. It is not a new auth library and not a replacement for a managed identity provider.

## Features

- Email and password with verification and password reset
- Google and GitHub login (enabled only when keys are set)
- Role-based access control with permissions
- httpOnly cookie sessions with refresh-token rotation and reuse detection
- Rate limiting, secure headers, input validation, audit log
- Angular app: auth pages, profile, admin pages
- Docker Compose with Postgres and a local mail catcher (Mailpit)
- CLI scaffolding (planned): `npx create-auth-template my-app`

## Quick start (planned)

```bash
git clone <your-copy> my-app && cd my-app
cp .env.example .env      # set values, see table below
docker compose up
```

Then open the web app at http://localhost:4200 and the mail catcher at http://localhost:8025.

## Configuration

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_ACCESS_SECRET` | Signs access tokens (long random value) |
| `COOKIE_SECURE` | `true` in production |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Mail delivery |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional Google login |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Optional GitHub login |
| `REQUIRE_EMAIL_VERIFICATION` | Block login until the email is verified |
| `SEED_ADMIN_EMAIL` | First admin account |

The API refuses to start in production if a required secret is missing or still a placeholder.

## Design decisions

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
packages/cli   create-auth-template
docs/          guides and security notes
```

## Tests

```bash
pnpm test        # unit
pnpm test:e2e    # API against real Postgres
```

## How this was built

This project was developed with Claude (Anthropic). I designed the product and wrote the security decisions into a spec together with Claude in chat, then implemented it phase by phase with Claude Code, each phase gated by a definition of done and tests. I reviewed the code and made the final decisions. Commits do not carry AI co-author trailers; this section is the disclosure.

## License

MIT
