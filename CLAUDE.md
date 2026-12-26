# CLAUDE.md

Working rules for Claude Code on **AuthTemplate**. Read this file and `SPEC.md` at the start of every session. Work one phase at a time, in order. `AGENTS.md` is for other AI assistants and for created projects, so keep it true when commands, paths or security rules change.

## Project in one paragraph

AuthTemplate is a secure-by-default authentication and authorization template. Clone it (or scaffold it with the CLI), set `.env` values (database URL, SMTP, OAuth client IDs), run one command, and a working NestJS API plus Angular or React app with sign-up, login, email verification, password reset, Google/GitHub login and role-based access control is running. It is a reference implementation built from proven libraries, not a new auth library.

## Language

- Reply in English. All code, comments, commit messages, docs and UI strings are English.

## Stack (check current versions before installing; do not trust memory)

- Monorepo, pnpm workspaces: `apps/api` (NestJS), `apps/web` (Angular), `apps/web-react` (React), `theme` (look of both web apps), `e2e` (browser tests of both web apps), `packages/cli`.
- API: NestJS, TypeScript strict, PostgreSQL, Prisma, Passport (Google, GitHub), argon2 (argon2id), nodemailer, @nestjs/throttler, helmet, zod for config, zod or class-validator for all input.
- Web: Angular (standalone components, signals), Angular Router guards, HttpClient interceptors.
- Second web app: React, Vite, React Router. No state library, no UI kit. `src/auth` imports nothing from outside, and its styles stay inside `.auth`. Both web apps behave the same and pass the same browser tests, so change both.
- Dev infra: Docker Compose (Postgres, Mailpit, api, web).
- Tests: Vitest + Supertest (API e2e against a real Postgres), Vitest for the web unit tests, Playwright (a few web flows). Vitest replaced Jest because NestJS 12 ships as ES modules only, and Vitest is the default runner of both the NestJS and Angular CLIs.
- CI: GitHub Actions (lint, typecheck, unit, e2e, build, dependency audit).

## Security rules (hard rules, never break)

1. **No custom cryptography.** Use argon2 for passwords, Node `crypto.randomBytes` for tokens, `jose` or `@nestjs/jwt` for JWT. No homemade hashing, signing or comparison.
2. **No secrets in the repo.** Only `.env.example` with placeholder values. `.env` is gitignored. The app must refuse to start in production if a required secret is missing or still a placeholder.
3. **Never store tokens in plain text.** Refresh, verification and reset tokens are stored hashed (SHA-256 of a 32-byte random value). Finding a token by its SHA-256 hash in the database is allowed, because the lookup only compares hashes of random values. Any comparison in application code must be constant-time.
4. **Never log secrets or PII.** No passwords, tokens, cookies or full emails in logs. Mask emails.
5. **Generic errors on auth endpoints.** Login, password reset and registration must not reveal whether an email exists (same response and similar timing).
6. **Validate every input** at the controller boundary with a whitelist DTO. Unknown fields are rejected.
7. **Cookies:** httpOnly, Secure (except local dev), SameSite=Lax, narrow path. Refresh cookie path is limited to the refresh endpoint.
8. **Authorization is deny-by-default.** A global guard requires auth; public routes must opt out with `@Public()`. Permission checks happen in guards on the server, never only in the UI.
9. **Every security-relevant event writes an audit log row** (login success/failure, password change, token reuse detected, role change).
10. If unsure about a security decision, stop and write the question into `docs/OPEN_QUESTIONS.md` instead of guessing.

## Architecture rules

- API modules: `auth`, `users`, `roles` (RBAC), `mail`, `audit`, `health`, `config`. Each module owns its DTOs, service, controller and tests.
- Business logic lives in services. Controllers only validate, call a service and shape the response.
- Providers are behind interfaces: `MailProvider` (SMTP default), `OAuthProviderConfig` (Google, GitHub). Adding a provider must not touch core auth code.
- Config is read once through a typed, validated config module. No `process.env` access outside it (enforced by ESLint).
- The web app never touches tokens in JavaScript. It relies on cookies and a `/auth/me` call.
- The CLI only copies and edits files from the template. It must not require network access except to install dependencies.

## Working style

- Small, focused commits. Conventional commit style (`feat:`, `fix:`, `test:`, `docs:`).
- **No AI attribution in commits.** Never add `Co-Authored-By: Claude` (or any similar trailer), "Generated with Claude Code" lines or emoji signatures to commit messages, PR descriptions or code comments. If a tool adds such a trailer by default, remove it before committing. (Claude's involvement is disclosed once, in the README, instead.)
- Each phase ends with its "Definition of done" in `SPEC.md`. Do not start the next phase until it passes. Run lint, typecheck and tests before declaring done.
- Write tests with the feature, especially for the security rules above (token reuse, expired token, wrong password, enumeration).
- No unmeasured claims in docs (no "blazing fast", no "military-grade"). State what is implemented and what is not.
- Keep dependencies minimal. Justify any new one in the commit body.
- When a library API is unclear, read its current docs rather than guessing.

## Out of scope (do not build unless SPEC says so)

MFA/TOTP, passkeys, SAML/enterprise SSO, multi-tenancy, a hosted service, mobile apps.

## Commands

- `pnpm dev` : build and run everything via Docker Compose, with live reload
- `pnpm test` : unit tests (API and web)
- `pnpm test:e2e` : API e2e tests
- `pnpm test:browser` : Playwright tests of the Angular app against the built API (`pnpm build` first), with `WEB_APP=web-react` of the React app
- `pnpm db:generate` : create the Prisma client (needed after install and after schema changes)
- `pnpm db:migrate --name <change>` : create and apply a migration in development
- `pnpm db:deploy` : apply existing migrations
- `pnpm db:seed` : add roles, permissions and the first admin (runs the built API, so `pnpm build` first outside Docker)
- `pnpm lint`, `pnpm typecheck`, `pnpm format:check` (`pnpm format` fixes formatting)
- `pnpm build` : production build of both apps and of the CLI with its copy of the template
- After a change in `apps/`, `e2e/`, `theme/`, `docs/` or the root files: `pnpm --filter ./packages/cli test`, because the CLI edits these files by their text
