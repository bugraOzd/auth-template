# Instructions for AI assistants

This file is for AI coding assistants that work in this repository. People may find it useful too.

## Which file to read

This is the repository of AuthTemplate itself.

- **You are asked to start a project from it:** follow [docs/ai-setup.md](docs/ai-setup.md). Do not build the project in this repository.
- **You are asked to change the template:** read [CLAUDE.md](CLAUDE.md), [SPEC.md](SPEC.md) and [CONTRIBUTING.md](CONTRIBUTING.md) first. They come before this file. The rest of this file also goes into every project that `create-auth-starter` creates.

## What this is

A pnpm monorepo with registration, login, email verification, password reset, social login, sessions, roles, permissions and an audit log already built. Extend these parts, do not build them again.

- `apps/api`: NestJS API with Prisma and PostgreSQL. ES modules, so relative imports end in `.js`
- `apps/api/src/config/config.ts`: Every environment variable, validated at the start
- `apps/api/src/roles/permissions.ts`: Every permission
- `apps/api/test`: Tests of the API over HTTP, against a real database
- `e2e`: Tests of the web app in a browser, against the real API
- `theme`: Colors, fonts and logo

### Angular

- `apps/web`: Angular app with standalone components, signals and Signal Forms
- `apps/web/src/app/app.routes.ts`: Every page and its guard
- `apps/web/src/app/api/models.ts`: Types of the API's answers, written by hand
- `apps/web/src/app/api/api.interceptor.ts`: Adds the CSRF header and refreshes the session
- `apps/web/src/app/home/home.ts`: First page after the login, meant to be replaced

### React

- `apps/web-react`: React app with Vite and React Router
- `apps/web-react/src/app.tsx`: The frame of the app and your own pages
- `apps/web-react/src/home.tsx`: First page after the login, meant to be replaced
- `apps/web-react/src/auth`: Pages for accounts, session and API client. It imports nothing from outside, and a test checks that
- `apps/web-react/src/auth/index.ts`: What your own pages can use, such as `api`, `useApi()`, `useSession()` and `<RequireLogin>`
- `apps/web-react/src/auth/routes.tsx`: Every page for accounts and its guard
- `apps/web-react/src/auth/api/models.ts`: Types of the API's answers, written by hand

## Before you write code

[README.md](README.md) describes the configuration, the API, the web app and the tests. Read the installed version of a library in `package.json` before you rely on what you remember about it.

## Guides

| Task                                          | Guide                                                        |
| --------------------------------------------- | ------------------------------------------------------------ |
| Add a feature: table, protected routes, page  | [docs/add-feature.md](docs/add-feature.md)                   |
| Connect a frontend in another framework       | [docs/connect-a-frontend.md](docs/connect-a-frontend.md)     |
| Change colors, fonts, logo, name or dark mode | [docs/theming.md](docs/theming.md)                           |
| Limit a route to some users                   | [docs/add-permission.md](docs/add-permission.md)             |
| Add a login provider                          | [docs/add-oauth-provider.md](docs/add-oauth-provider.md)     |
| Change the look or text of mails, or add one  | [docs/mails.md](docs/mails.md)                               |
| Send mails another way                        | [docs/switch-mail-provider.md](docs/switch-mail-provider.md) |
| Put it on a server                            | [docs/deployment.md](docs/deployment.md)                     |
| Threats, defenses and what is not covered     | [docs/SECURITY.md](docs/SECURITY.md)                         |

## Commands

If `pnpm` is missing or fails to switch to the pinned version, use `npx pnpm@12.30.1` instead.

```bash
pnpm install
pnpm db:generate                    # Prisma client, after an install or a change of the schema
docker compose up --build --wait    # starts everything with the current code, then returns
docker compose logs api             # when something does not start
```

`pnpm dev` starts the same with live reload, but keeps running. Start it in the background.

Before you call a change done, run all of these:

```bash
pnpm lint
pnpm format:check    # pnpm format fixes it
pnpm typecheck
pnpm test
docker compose --profile test up --detach --wait postgres-test mailpit-test
pnpm test:e2e
pnpm build
pnpm test:browser    # needs the build, and once: pnpm --filter ./e2e exec playwright install chromium
```

The tests create their own database and do not touch the one of the running app. Never delete the volumes of Docker Compose to fix a problem, because they hold the data of the running app.

## Rules

These keep the login safe. If a task seems to need an exception, ask first.

1. **Every route needs a session** unless it has `@Public()`. Do not add `@Public()` to get rid of a 401.
2. **A session is not enough for data that belongs to someone.** Put the user ID from `@CurrentSession()` into the database query, never one from the request. For everything else, use `@RequirePermissions()`. The guards of the web app only decide what to show.
3. **List each new route** with its expected access in `apps/api/test/support/routes.ts`. If that test fails, check whether the route is meant to be that open before you change the list.
4. **Validate every input** with `validated()` and a `z.strictObject()`.
5. **No tokens in the web app.** They are in httpOnly cookies, and the API client of the web app does the rest. Do not put them into `localStorage` or an `Authorization` header.
6. **Answers must not show whether an email address has an account.** This applies to registration, login and password reset.
7. **No own cryptography,** and no tokens or passwords stored as plain text.
8. **No secrets or full email addresses** in logs, in the audit log or in Git.
9. **Read settings through `APP_CONFIG`,** not `process.env`. Put new variables into `config.ts` and, without a real value, into `.env.example`.
10. **Record security events** with `AuditService`, for example a change of someone's rights.
11. **Do not weaken a test or a check** to make it pass.

## Secrets

`.env` has real secrets. Do not print it, copy it or commit it. If a value is missing, such as a client secret or the password of a mail server, tell the user which variable to fill in, and do not ask for the value in the chat.

## Not included

MFA, passkeys, SAML and multi-tenancy. If a task needs one of these, say so before you start.
