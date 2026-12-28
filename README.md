# AuthTemplate

A secure-by-default authentication and authorization template. Set your database, mail and OAuth keys, run one command, and get a working NestJS API and an Angular or React app. Or take only the API and connect your own frontend.

![Demo: create an account, open the link in the mail, log in and see the profile](docs/images/demo.gif)

> Status: in development. Phases 0 to 14 are built: the API and both web apps have registration, email verification, login, sessions, password reset, password change, login with Google and GitHub, role-based access control and an audit log. One command starts everything, and there are images for production. A command line tool, `create-auth-starter` on npm, creates a project with only the parts you choose. Login with real Google and GitHub keys and a deployment on a public server have not been tried yet. See `SPEC.md` for the phase plan.

## Why

Almost every project needs the same things: sign-up, login, email verification, password reset, social login and roles. AuthTemplate is a reference implementation of these built from proven libraries (argon2, Passport, Prisma), with the security decisions written down and tested. It is not a new auth library and not a replacement for a managed identity provider.

## Features

Built, with e2e tests:

- Registration and login with email and password
- Email verification, password reset and password change, with single-use links
- Google and GitHub login, each enabled only when its keys are set, tested against a mocked provider
- httpOnly cookie sessions with refresh-token rotation and reuse detection
- Authentication required on every route that does not opt out
- Role-based access control: roles with permissions, admin endpoints for users, roles and the audit log
- OpenAPI docs of every route, off in production by default
- Rate limiting, secure headers, CORS for one origin, CSRF header check, input validation
- Log output with secrets and emails masked by pattern
- Audit rows for logins, logouts, refused requests, refresh-token reuse, email verification, password changes, linked or unlinked providers, role changes, and activated or deactivated users

In the web app, tested in a browser:

- Pages for all of the above: login, registration, mail links, profile, users, roles, audit log
- A session that refreshes without the user noticing, also with several tabs open
- Light and dark mode. Colors, fonts, logo and name are each set in one place, see the [guide](docs/theming.md)
- Forms that work with the keyboard only and connect their errors to the fields for screen readers

Command line tool, tested for each combination of login providers and admin pages:

- Creates a project with the Angular app, the React app or only the API
- Puts it under your name, without the login providers and admin pages you do not want, and with random secrets in `.env`. See [Create a project](#create-a-project)

## Screenshots

All people in the pictures are made up.

| Login | Dark mode | Profile |
|---|---|---|
| ![Login page with email, password, Google and GitHub](docs/images/login.png) | ![The same login page in dark mode](docs/images/login-dark.png) | ![Profile page with password change and linked accounts](docs/images/profile.png) |

| Users | Roles |
|---|---|
| ![List of users with their roles](docs/images/users.png) | ![List of roles with their permissions](docs/images/roles.png) |

![Audit log with a role change, a new role and a login](docs/images/audit-log.png)

## Quick start

This runs the template itself. To start your own project from it, see [Create a project](#create-a-project).

Needs Git and Docker with Compose. The values in `.env.example` work for local development as they are.

```bash
git clone <your-copy> my-app && cd my-app
cp .env.example .env
docker compose up --wait
```

The last command builds the images, creates the database tables and the roles, and returns when everything runs. Then:

1. Open http://localhost:4200 and create an account.
2. Open http://localhost:8025, where all mails arrive, and follow the link in the mail.
3. Log in.

Measured once, on 26 December 2026 on a Mac with Apple silicon: 172 seconds from `git clone` to a logged-in user, 168 of them for the last command. The build cache was empty, but the images of PostgreSQL and Mailpit were already there. A script did the three steps in the browser. Your time will differ with your connection and machine.

| Address | What it is |
|---|---|
| http://localhost:4200 | Web app |
| http://localhost:8025 | Mailpit, catches all mails |
| http://localhost:3000/api/docs | Every route of the API, see [API](#api) |

**Become admin:** set `SEED_ADMIN_EMAIL` in `.env`, and run `docker compose up --wait` again. An account that already exists and is verified becomes an admin. For a new address, use "Forgot your password?" to set a password.

**"Port is already allocated" or "address already in use":** another program uses the port. If it is 5432, you probably run PostgreSQL already. Set `POSTGRES_PORT=5434` in `.env`, and the same port in `DATABASE_URL`. A database tool also has to connect to that port, otherwise it shows the other PostgreSQL.

**Something does not start:** `docker compose logs api`. `docker compose down` stops everything and keeps the data.

### Development

`pnpm dev` starts the same services with live reload. It needs Node.js and pnpm. After `pnpm install` and `pnpm db:generate` (creates the Prisma client), `pnpm lint`, `pnpm typecheck` and `pnpm build` also work outside Docker. If the pnpm on your machine fails to switch to the pinned version, use `npx pnpm@12.30.1` instead of `pnpm`.

Every start of the API container applies new migrations and runs the seed. Both change nothing when there is nothing new.

The Angular app runs by default. For the React app, set `WEB_APP=web-react`. Docker Compose reads it from the environment or from `.env`, also for the production images. `pnpm test:browser` reads it from the environment only. A project made by the CLI has only one web app and no such variable.

### Guides

- [Add a feature](docs/add-feature.md), with a table, protected routes, tests and a page
- [Add a permission](docs/add-permission.md)
- [Add the login to an existing React app](docs/add-to-react-app.md)
- [Connect a frontend in another framework](docs/connect-a-frontend.md), such as Vue or Svelte
- [Add a login provider](docs/add-oauth-provider.md)
- [Change the mails](docs/mails.md)
- [Switch the mail provider](docs/switch-mail-provider.md)
- [Deployment](docs/deployment.md)

## Create a project

`create-auth-starter` creates a project from this template. It needs Node.js 22.22.3, 24.15 or 26 (or a later version of these lines), but no clone of this repository:

```bash
npx create-auth-starter my-app
```

It asks for the web app (Angular, React or none), the login providers, where mails go, whether you want the admin pages, and the email address of the first admin. Then it writes the project and installs its packages. [Its README](packages/cli/README.md) lists the flags that answer these questions, and what is left out with each answer.

**With another framework:** choose "No web app", or use `--web none`. The project then has the API, the database and the mails, and [a guide](docs/connect-a-frontend.md) for connecting any frontend that runs in the browser. It has no ready-made pages, and does not cover server-side rendering, as in Next.js.

### With an AI assistant

Give an AI coding assistant this task:

> Read https://github.com/bugraOzd/auth-template/blob/main/docs/ai-setup.md and create a project from it. Ask me the questions listed there first.

[That guide](docs/ai-setup.md) covers new projects only. For an existing React app, there is [another one](docs/add-to-react-app.md), and nothing merges the code automatically. The created project has an `AGENTS.md` with its commands, guides and security rules. Claude Code reads it through `CLAUDE.md`. The commands in both files were tried on one Mac, but no assistant has done the whole task from them yet.

Do not run `npx create-auth-template`. That name on npm belongs to a project of someone else.

## Configuration

All variables are validated at startup.

| Variable | Purpose |
|---|---|
| `NODE_ENV` | `development`, `test` or `production`. Defaults to `production`, so the strict checks apply if it is forgotten |
| `PORT` | API port, default `3000` |
| `WEB_ORIGIN` | Origin of the web app, the only one CORS allows. Required in production, where it must use https. Defaults to `http://localhost:4200` elsewhere |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Local Postgres container |
| `POSTGRES_PORT` | Optional. Port of that container on your machine, default `5432`. Set another one if you already run PostgreSQL |
| `TRUST_PROXY_HOPS` | Optional. How many proxies in front of the API add to `X-Forwarded-For`, default `0`. See [deployment](docs/deployment.md#3-check-the-client-addresses) before you set it |
| `DATABASE_URL` | PostgreSQL connection string. Docker Compose builds its own from `POSTGRES_*` |
| `JWT_ACCESS_SECRET` | Signs access tokens (random value, at least 32 characters) |
| `COOKIE_SECURE` | Defaults to `true`. The API refuses `false` in production |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Mail delivery. Port 465 uses TLS from the start, other ports STARTTLS. In production, mail is not sent without TLS. `SMTP_USER` and `SMTP_PASS` are optional, but must be set together |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional Google login, see [Social login](#social-login) |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Optional GitHub login, see [Social login](#social-login) |
| `REQUIRE_EMAIL_VERIFICATION` | Defaults to `true`: login needs a verified email. With `false`, registering and then logging in shows whether an address was free |
| `API_DOCS_ENABLED` | Optional. The [API docs](#api) at `/api/docs`. Off by default in production, on elsewhere |
| `SEED_ADMIN_EMAIL` | First admin account, see [Roles and permissions](#roles-and-permissions) |

The API refuses to start in production if a required secret is missing or still a placeholder, or if `JWT_ACCESS_SECRET` has fewer than 8 different characters.

## API

With the stack running, http://localhost:3000/api/docs shows every route in Swagger UI and can send requests. Log in there with `POST /api/auth/login`, or in the web app: both use the same cookies. The page fills in the `X-Requested-With` header. The OpenAPI document for other tools is at `/api/docs-json`.

The docs come from the code: `validated(schema)` checks a request and describes it, `@Answer()` sets the status and describes the answer, and `@Public()` and `@RequirePermissions()` say who can use a route. `test/api-docs.e2e-spec.ts` fails when a route is missing, and compares the described answers of the main routes with real ones. Set `API_DOCS_ENABLED=true` to serve the docs in production. They have no login and no rate limit.

State-changing requests need an `X-Requested-With` header with any value.

| Route | Success | Notes |
|---|---|---|
| `POST /api/auth/register` | 202 | Body: `email`, `password`, `displayName`. Does not log in. Sends a mail. Same answer for a taken email |
| `POST /api/auth/verify-email` | 204 | Body: `token`. 400 for any token that does not work |
| `POST /api/auth/resend-verification` | 202 | Body: `email`. Always the same answer |
| `POST /api/auth/login` | 200 | Body: `email`, `password`. Sets both cookies and returns the user. An unverified email gets the same 401 as a wrong password, and a new link by mail |
| `POST /api/auth/refresh` | 204 | Replaces both cookies |
| `POST /api/auth/logout` | 204 | Clears both cookies and revokes the session, also with an expired access token |
| `POST /api/auth/forgot-password` | 202 | Body: `email`. Always the same answer |
| `POST /api/auth/reset-password` | 204 | Body: `token`, `password`. Verifies the email and ends all sessions |
| `POST /api/auth/change-password` | 204 | Needs a session. Body: `currentPassword`, `newPassword`. Ends all other sessions and replaces both cookies |
| `GET /api/auth/me` | 200 | The logged-in user, with `hasPassword`, `linkedProviders` and `permissions` |
| `GET /api/auth/providers` | 200 | The login providers that have keys |
| `GET /api/auth/<provider>` | 302 | Open it in the browser, not with a script. Redirects to the provider. 404 without keys |
| `GET /api/auth/<provider>/callback` | 302 | Sets both cookies and redirects to `WEB_ORIGIN`, or to `/login?error=<code>` |
| `DELETE /api/auth/<provider>` | 204 | Needs a session. Unlinks the provider. 409 if it is the only way to log in |
| `GET /api/users` | 200 | `users:read`. Pages: `?page=1&pageSize=20`, at most 100 per page |
| `PATCH /api/users/:id` | 200 | `users:write`. Body: `displayName`, `isActive`. Deactivating ends all sessions |
| `PUT /api/users/:id/roles` | 200 | `roles:manage`. Body: `roleIds`. Replaces all assigned roles |
| `GET /api/roles` | 200 | `roles:manage`. All roles with their permissions |
| `POST /api/roles` | 201 | `roles:manage`. Body: `name`, optional `description` and `permissions` |
| `PUT /api/roles/:id/permissions` | 200 | `roles:manage`. Body: `permissions`. Replaces all |
| `GET /api/audit` | 200 | `audit:read`. Newest first, pages like the users |
| `GET /api/health` | 200 | Liveness only |

Routes that name a permission answer 401 without a session and 403 without the permission.

Refresh, logout, me, providers, unlinking and the routes that need a permission allow 100 requests per minute per IP, the other auth routes 10 each. Health has no limit.

### Roles and permissions

A route is closed to everyone without a session unless it has `@Public()`. To ask for more, add a decorator:

```ts
@RequirePermissions('users:read') // all of the listed permissions
@Roles('admin', 'support') // one of the listed roles
```

On a class, a decorator covers every route, and one on a method adds to it. A route without either is open to every logged-in user. `test/route-inventory.e2e-spec.ts` lists who can reach each route and fails when a new one is missing there.

To add a permission, see the [guide](docs/add-permission.md).

- **`admin`** always has every permission. The last admin who can log in cannot be demoted or deactivated.
- **`user`** belongs to every active user and is not listed among a user's roles. It has no permissions until you add some.
- Nobody can hand out, take away or act on more than they have. A user with only `roles:manage` cannot become an admin, and one with `users:write` cannot deactivate an admin.
- Roles can only be given to accounts with a verified email.
- Permissions are read from the database, so a change applies to the next request.

**First admin:** set `SEED_ADMIN_EMAIL` and run the seed, best before anyone can register. With Docker Compose, the seed runs at every start of the API. It creates the account without a password. Use "Forgot your password?" on the login page with that address to set one. If the address already has a verified account, that account becomes an admin. An unverified one is refused, because someone else may have registered it. Once an admin can log in, the setting has no effect.

### Social login

Create an OAuth client, and set its ID and secret in `.env`:

- **Google:** a [client of type "Web application"](https://console.cloud.google.com/apis/credentials) with the callback URL `<WEB_ORIGIN>/api/auth/google/callback`
- **GitHub:** an [OAuth app](https://github.com/settings/developers) with the callback URL `<WEB_ORIGIN>/api/auth/github/callback`

For local development, `<WEB_ORIGIN>` is `http://localhost:4200`. The API must be reachable under `/api` on `WEB_ORIGIN`.

What happens after the provider confirms who the user is:

| Situation | Result |
|---|---|
| The provider account is already linked | Login |
| The provider has not verified the email | Refused, whether or not a local account exists |
| No local account has this email | A new account without a password |
| A verified local account has this email | Linked. Password and sessions stay |
| An unverified local account has this email | Linked, but its password, sessions and open mail links are removed, because someone else may have registered it |
| The local account is linked to another account of the same provider | Refused |

A user without a password can set one through the password reset. After unlinking, logging in with the same provider and email links it again.

The error codes for the login page are `oauth_cancelled`, `oauth_email_not_verified` and `oauth_failed`. The exact reason of a failure is in the audit log. The login page shows a text for each.

The e2e tests run the Passport strategies against a local stand-in for the providers. To add a provider, see the [guide](docs/add-oauth-provider.md).

### Mails

Verification links work for 24 hours, reset links for 30 minutes. Each works once, and a new link replaces the older one of the same type. An account gets at most one verification mail, one reset mail and one "you already have an account" mail in 60 seconds. Further requests get the usual answer, but no mail.

Links point to `/verify-email` and `/reset-password` on `WEB_ORIGIN`, with the token after `#token=`. Browsers do not send that part to servers, so it does not end up in access logs. The pages remove it from the address bar. The verification page waits for a click, because some mail scanners open every link.

All mails share one design with the name, colors and logo of the web app. To change it, or to edit and add mails, see the [guide](docs/mails.md). To deliver mail another way than SMTP, see [this one](docs/switch-mail-provider.md).

## Web app

Guards only decide what to show. Protect the data in the API, with `@RequirePermissions()`.

The browser holds the tokens in httpOnly cookies, so the web app cannot read them. It stores only the choice of light or dark mode. Only one tab refreshes at a time, because the API takes a refresh token that arrives twice for a stolen one. This uses the Web Locks API, which browsers offer on https and on localhost.

The colors, fonts and the logo are in `theme`. The [guide](docs/theming.md) also covers the name and dark mode.

### Angular

`apps/web` is an Angular app with standalone components, signals and Signal Forms. The parts to know:

| Part | What it does |
|---|---|
| `src/app/session/session.ts` | Who is logged in. `session.can('users:read')` for a permission |
| `src/app/session/guards.ts` | `authGuard`, `guestGuard` and `requirePermission('users:read')` for routes |
| `src/app/session/has-permission.ts` | `<a *appHasPermission="'users:read'">` shows an element only with a permission |
| `src/app/api/api.interceptor.ts` | Adds the CSRF header. After a 401 it refreshes the session and sends the request once more |
| `src/app/forms` | Text field with label and errors, submit button, and `apiForm()`, which shows at each field what the API refuses |
| `src/app/home/home.ts` | The first page after login. Your application starts here |

### React

`apps/web-react` is a React app with Vite and React Router. The parts to know:

| Part | What it does |
|---|---|
| `src/app.tsx` | The frame of the app and your own pages |
| `src/home.tsx` | The first page after login. Your application starts here |
| `src/auth` | The pages for accounts, with the session, the API client and their styles. It imports nothing from outside, and its styles apply only inside its pages |
| `src/auth/index.ts` | What your pages can use: `<RequireLogin>`, `<RequirePermission>`, `<HasPermission>`, `useSession()`, `useApi()`, `api`, and the parts of a form |

## Database changes

Edit `apps/api/prisma/schema.prisma`, then create and apply a migration with `pnpm db:migrate --name <change>`. It uses `DATABASE_URL` from the environment or from `.env`. `pnpm db:deploy` applies existing migrations without creating new ones. In Docker Compose, a start of the API applies them.

## Design decisions

- **Sessions:** 15-minute access token and a rotating refresh token in httpOnly cookies. JavaScript never sees a token. Reusing an old refresh token revokes the whole token family. Every request checks that the session still exists, so logout also ends a copied access token. This costs one query per request.
- **Passwords:** argon2id (64 MiB, 3 passes, 4 lanes), 10 to 128 characters, a small common-password list, no composition rules.
- **No account enumeration:** every auth route responds the same for known and unknown emails. Login and register do the same hashing work, and mails are looked up and sent after the response. This needs `REQUIRE_EMAIL_VERIFICATION` to stay on. The response times themselves are not measured.
- **Social login:** `state` and PKCE bind the callback to the browser that started it. Accounts are found by the provider's permanent ID, never by email once linked. Provider tokens are used once to read the profile and not stored.
- **Authorization:** deny by default; public routes opt out explicitly. Permissions are not in the access token, so removing a role does not have to wait for the token to expire.

The threat model, the audit events and a checklist against OWASP ASVS 5.0, with its gaps, are in [`docs/SECURITY.md`](docs/SECURITY.md). Undecided points and their current defaults are in [`docs/OPEN_QUESTIONS.md`](docs/OPEN_QUESTIONS.md).

## What this is not

No MFA, passkeys, SAML or multi-tenancy. It is also code that you copy and maintain, not a library that you update: a later fix in the template does not reach your project by itself.

[The comparison](docs/comparison.md) with Auth.js, Better Auth, Keycloak, Supabase Auth, Clerk and ASP.NET Core Identity says when one of them is the better choice.

## Project layout

```
apps/api       NestJS API
apps/web       Angular app
apps/web-react React app with the same pages
theme          colors, fonts and logo of both
e2e            browser tests, the same for both
packages/cli   create-auth-starter, creates a project from the rest
docs/          guides, comparison, security notes and open questions
```

## Tests

```bash
pnpm test        # unit
docker compose --profile test up --detach --wait postgres-test mailpit-test
pnpm test:e2e    # API over HTTP against a real Postgres and Mailpit
pnpm build       # test:browser runs the built API
pnpm --filter ./e2e exec playwright install chromium   # once
pnpm test:browser   # web app in Chromium, against the real API
pnpm audit       # known vulnerabilities in dependencies, also in CI
```

The browser tests use the ports 4300 and 3100, so `pnpm dev` can keep running. With `WEB_IMAGE`, they test the production image of the web app instead of the dev server, as CI does (see `e2e/playwright.config.ts`).

Each e2e and browser run creates its own database, applies the migrations and drops the database at the end. It does not touch the development database. Set `TEST_DATABASE_URL` to use another server; that user must be allowed to create databases.

## Versions

Exact versions of all packages are pinned in `package.json` files and `pnpm-lock.yaml`.

| Component | Version |
|---|---|
| Node.js | 26 (LTS) in Docker and CI; `^22.22.3` and `^24.15.0` are allowed by `engines` but not covered by CI |
| pnpm | 12.30.1 |
| NestJS | 12.7.6 |
| Angular | 22.3.4 |
| React, React Router | 19.3.1, 8.5.5 |
| TypeScript | 6.0.3 (Angular 22 does not support 7 yet) |
| Prisma (CLI, client, pg adapter) | 7.10.1 |
| argon2 | 0.45.3 |
| jose | 6.3.1 |
| @nestjs/throttler | 6.8.0 |
| helmet | 9.0.0 |
| cookie-parser | 1.4.7 |
| nodemailer | 11.1.0 |
| passport | 0.7.0 |
| passport-google-oauth20 | 2.0.0 |
| passport-github2 | 0.1.12 |
| zod | 4.6.7 |
| Vitest | 5.1.2 |
| Playwright | 1.66.1 |
| nginx (production image of the web app) | 1.30 |
| PostgreSQL | 18 |
| Mailpit | 1.35 |

## How this was built

This project was developed with Claude (Anthropic). I designed the product and wrote the security decisions into a spec together with Claude in chat, then implemented it phase by phase with Claude Code, each phase gated by a definition of done and tests. I reviewed the code and made the final decisions. Commits do not carry AI co-author trailers; this section is the disclosure.

## Contributing

[CONTRIBUTING.md](CONTRIBUTING.md) says how to set up the project and what a change needs. Report security problems [privately](docs/SECURITY.md#reporting-a-vulnerability).

## License

[MIT](LICENSE). A project made from the template has to keep the license text. `create-auth-starter` puts it there as `LICENSE-TEMPLATE`. You choose the license of your own code.
