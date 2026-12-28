# SPEC.md

## 1. Goal

Remove the repeated work of building authentication and authorization. A developer sets their database, SMTP and OAuth keys and gets a working, secure-by-default NestJS API and Angular app. The project is a side project and a portfolio piece, so decisions are documented and security claims are backed by tests.

Non-goals: replacing Keycloak/Auth0, MFA, multi-tenancy, being a hosted service.

## 2. Decisions

| Topic | Decision | Why |
|---|---|---|
| Backend | NestJS (TypeScript) | Chosen by the author; strong module/guard model |
| Frontend | Angular (standalone, signals) | Author's main stack |
| Database | PostgreSQL + Prisma | Typed schema and simple migrations |
| Sessions | Short-lived access JWT (15 min) and rotating opaque refresh token (7 days), both in httpOnly cookies | XSS cannot read tokens; rotation limits theft |
| Refresh reuse | Reuse of a rotated token revokes the whole token family | Detects token theft |
| CSRF | SameSite=Lax cookies plus required custom header (`X-Requested-With`) on state-changing requests | Simple and effective for a same-site SPA |
| Password hashing | argon2id | Current recommendation |
| Password policy | Min 10 chars, max 128, check against a small common-password list; no composition rules | NIST-style guidance |
| Email | `MailProvider` interface, SMTP via nodemailer; Mailpit in dev | Provider-agnostic |
| Social login | Passport Google and GitHub strategies, account linking by verified email | Proven libraries |
| Social login flow | `state` and PKCE (S256), both kept in a 10-minute httpOnly cookie that is limited to the callback path. The provider's tokens are not stored | Binds the callback to the browser that started the login; no server-side session needed |
| Social login and an unverified local account | Link, and in the same transaction remove the password, end all sessions, delete open mail links, replace the display name and mark the email verified | Anyone can register an address they do not own. The provider has shown who owns it, so nothing set before may give access. The owner can set a password through the reset |
| One account per provider | A user has at most one Google and one GitHub account. Another one with the same email is refused | An address can be given to a new person. Unlinking is unambiguous |
| Unlinking | Refused while it is the last way to log in | Nobody can lock themselves out |
| RBAC | Users have roles; roles have permissions (`resource:action`); guard checks permissions | Flexible, simple |
| When an access token ends | After 15 minutes, or as soon as its session has ended. The guard looks the session up on every route that is not public | Otherwise a copied token would work for up to 15 minutes after logout, a password reset or detected reuse. Costs one query per request |
| Where permissions are read | From the database on every route that needs one, not from the access token | A removed role or a deactivated user is refused on the next request. Costs a few small queries on those routes |
| Who may change roles | Besides the permission for the route, a user must have everything that they hand out, take away, or that the user they change has. Only an admin can do this with the admin role | Otherwise `roles:manage` alone would be enough to become an admin |
| Admin role | Always has every permission and cannot be changed. The last admin who is active and verified cannot be demoted or deactivated | Nobody can lock everyone out |
| Default role | Every active user has the role `user` without a row in `UserRole` | Registration does not depend on the seed and does no extra work for a free email |
| Roles for unverified accounts | Refused | Someone else may have registered the address |
| First admin | The seed creates the account of `SEED_ADMIN_EMAIL` without a password; the owner sets one through the password reset. An existing account becomes admin only if it is active and verified. Does nothing once an admin can log in | No password in the configuration, and registering the address first gains nothing |
| Refused requests | A 403 for a logged-in user is written to the audit log, with the route pattern and not the URL | Shows attempts to get more rights. A URL could contain something private |
| Log redaction | The logger masks what looks like a secret, a token or an email | Safety net for messages of libraries. Code must still not log them |
| Production checks | Besides placeholders, `http` origins and secrets with fewer than 8 different characters are refused | Catches settings that would make cookies or tokens unsafe |
| Response headers | CSP `default-src 'none'` on every answer of the API except the docs, and `Cache-Control: no-store` on every answer | It sends JSON and redirects only, often with personal data |
| Client IP behind proxies | `TRUST_PROXY_HOPS`, the number of proxies that add to `X-Forwarded-For`. 0 by default, which ignores the header | Trusting the header without knowing the proxies would let clients invent an address and get around the rate limits. A default of 0 fails on the safe side |
| First start | In development, every start of the API container applies migrations and runs the seed. In production, both are a separate step with its own image | One command to try it. In production, several instances must not migrate at the same time, and the API image has no Prisma CLI |
| Production images | nginx serves the built web app and passes `/api` on. The API image has no development dependencies. Neither runs as root. TLS is up to the deployment | One origin, as the cookies need it |
| Headers of the web app | CSP with scripts and styles from the same origin only. Inline styles are allowed for the Angular app and not for the React app | Angular adds component styles as inline style elements. Without this, a component with styles would work in development and break in production. React needs no exception |
| API docs | `@nestjs/swagger` at `/api/docs`, generated from the zod schemas that validate requests. `API_DOCS_ENABLED` decides, by default off in production. Served without a login, and with a CSP of their own that allows inline styles but no inline scripts | One description cannot differ from the other. An attacker gets no list of routes from a deployment that did not ask for it |
| Vulnerable dependencies | `pnpm audit` fails CI from moderate severity on, also weekly. Fixes come as updates or overrides | Advisories appear without a change in the repository |
| Who is logged in, for the web app | `GET /api/auth/me` returns the permissions and linked providers, `GET /api/auth/providers` the providers that are turned on. The web app uses them only to decide what to show | Two lists in two places would drift apart. The API checks every request anyway |
| Refresh in several tabs | One tab refreshes at a time (Web Locks API), and asks first whether another one has done it. The API has no grace period | A grace period would also help a thief. Needs https or localhost, like the lock itself |
| Login or logout in another tab | The other tabs forget the user at once and ask the API again. Pages that need a login close and open again, others stay as they are. No tab reloads | They would show the previous user while acting as the new one. A reload would also lose what is not saved on a page for everyone |
| Opening a verification link | The page asks for a click. The token is removed from the address | Mail scanners that open links must not verify an address. Costs one click |
| Password fields | One field with "show" instead of typing it twice | Allows password managers and pasting, and shows typing mistakes |
| Look of the web app | Colors and fonts are CSS variables in `theme`, next to the logo. The name is the `<title>` of `index.html`. No theme editor and no set of themes | Each is changed in one place. The folder does not depend on a framework, so both web apps use it |
| Dark mode | Follows the device. The user can choose light or dark, which is kept in local storage and applied by a small script file before the page is drawn | The page does not appear in the wrong colors first. An inline script would need an exception in the CSP |
| Look of the mails | One layout for all mails, with the name, colors and logo in `apps/api/src/mail`. The colors repeat those of the web theme, and a unit test fails when they differ. No template engine | Most mail programs know neither CSS variables nor `light-dark()`, and the API image does not contain the web theme. A mail is a list of texts and links, which TypeScript checks and one function escapes |
| Logo in mails | A PNG that is part of each mail | Mail programs often block images from the web, and Gmail does not show `data:` images. Adds about 2 KB to each mail |
| Second web app | React, next to the Angular one. A project made by the CLI gets one of them, always in `apps/web`. Both use the same API, theme and browser tests | The author wants to use the template in a React project. One set of browser tests keeps the two from drifting apart. Costs a second app to maintain |
| React setup | Vite and React Router. No state library and no UI kit. The auth pages are one folder that does not depend on the rest of the app, and their styles apply only inside it | The folder can be moved into an existing React app without changing how that app looks |
| No web app | The CLI can leave out both web apps (`--web none`), with the theme and the browser tests. The project has the API, the database and the mails, and a guide for connecting any frontend that runs in the browser. NestJS stays the only backend | The API is plain HTTP with cookies, so it does not depend on a framework. Pages for each framework would be about 2,000 lines each to maintain. Another backend would be a second implementation of all security code |
| API prefix | Global `/api` prefix in every environment | The refresh cookie path (`/api/auth/refresh`) is the same everywhere, so no deployment can set it wrongly |
| Prisma version | 7.10.1 for the CLI, client and adapter | Matching set, maintained until June 2028; Prisma 8 replaces the client API and had its first stable release in December 2026 |
| Rate limiting | `@nestjs/throttler`, stricter on login, register, reset | Brute-force defense |
| Validation | Whitelist DTOs, reject unknown fields | OWASP |
| Repo layout | pnpm monorepo | Shared types, one clone |
| Distribution | GitHub template repo and a CLI, `create-auth-starter` | Chosen by the author. `create-auth-template` belongs to someone else on npm. The name has no framework in it, because others may follow |
| How the CLI removes features | Edits in the CLI, each of which fails if the template does not look as expected. No markers in the code of the template | Whoever clones the template sees normal code. A change that breaks the CLI fails its tests |
| License | MIT, copyright "AuthTemplate contributors". A project made by the CLI has the text as `LICENSE-TEMPLATE`, and its packages name no license | MIT asks to keep the text. The license of the code added later is the choice of its owner |
| Secrets in the CLI | It creates the JWT secret and the database password at random. It does not ask for client secrets or the SMTP password, and has no flags for them | Flags end up in the shell history and in process lists. The owner puts these into `.env` |
| Instructions for AI assistants | `AGENTS.md`, in the template and in created projects. A created project also gets a `CLAUDE.md` that only imports it. `docs/ai-setup.md` covers creating a project. No `llms.txt` | Many assistants read `AGENTS.md`. Older versions of Claude Code read only `CLAUDE.md`. `llms.txt` is meant for websites, and there is none |
| Adding the template to an existing application | Not supported | The CLI only writes to an empty directory. A merge would need decisions about users, sessions and tables that no tool can make |
| What stays without a login provider | The code that all providers share, with its tests. The routes answer 404 | A provider can be added later. Costs some code that is not used |
| What stays without the admin pages | The API routes for users, roles and the audit log | Permissions need a way to be managed |

Check current library versions before installing. Record exact versions in the README.

## 3. Data model (Prisma)

- `User`: id (uuid), email (unique, lowercased), emailVerifiedAt, passwordHash (nullable for social-only), displayName, isActive, createdAt, updatedAt.
- `Role`: id, name (unique), description. `Permission`: id, key (unique, e.g. `users:read`). `RolePermission`, `UserRole` join tables.
- `OAuthAccount`: id, userId, provider (unique per user), providerAccountId (unique per provider).
- `RefreshToken`: id, userId, familyId, tokenHash (unique), expiresAt, revokedAt, replacedById, userAgent, ip, createdAt.
- `EmailToken`: id, userId, type (`VERIFY` | `RESET`), tokenHash, expiresAt, usedAt.
- `AuditLog`: id, userId (nullable), event, ip, userAgent, metadata (json, no secrets), createdAt.
- Seed: roles `admin`, `user`; permissions `users:read`, `users:write`, `roles:manage`, `audit:read`; first admin from env (`SEED_ADMIN_EMAIL`). The permission list lives in `apps/api/src/roles/permissions.ts`; running the seed again adds new ones.

## 4. API surface

Every path starts with `/api`, in every environment.

Auth: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/auth/refresh`, `POST /api/auth/verify-email`, `POST /api/auth/resend-verification`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`, `POST /api/auth/change-password`, `GET /api/auth/me`, `GET /api/auth/providers`, `GET /api/auth/google` + callback, `GET /api/auth/github` + callback, `DELETE /api/auth/google` and `DELETE /api/auth/github` (unlink).
Users/RBAC (permission-protected): `GET /api/users`, `PATCH /api/users/:id`, `PUT /api/users/:id/roles`, `GET /api/roles`, `POST /api/roles`, `PUT /api/roles/:id/permissions`, `GET /api/audit`.
Ops: `GET /api/health`. OpenAPI docs at `/api/docs`, and the document at `/api/docs-json` (disabled in production by default).

## 5. Phases

Each phase has a Definition of done (DoD). Do not start the next phase until it passes.

### Phase 0: Skeleton
Monorepo, NestJS app, Angular app, Docker Compose (Postgres, Mailpit), typed config with validation, `.env.example`, lint/format/typecheck, `/api/health`, CI running lint + typecheck + build.
DoD: `docker compose up` starts all services; `/api/health` returns OK; CI green.

### Phase 1: Users and email/password
Prisma schema and migration, register, login, argon2id, access + refresh cookies, rotation with reuse detection, logout, `/api/auth/me`, global auth guard with `@Public()`, rate limiting, helmet, CORS, CSRF header check.
DoD: e2e tests cover register, login, wrong password, refresh rotation, reuse detection (family revoked), logout, rate limit; no endpoint reveals email existence.

### Phase 2: Email verification and password reset
`MailProvider` + SMTP, HTML/text templates, verify email, resend, forgot/reset password, tokens hashed and single-use with expiry, reset revokes all sessions, change-password.
DoD: e2e tests read mails from Mailpit API; expired/used/invalid tokens rejected; unverified users handled per config (`REQUIRE_EMAIL_VERIFICATION`).

### Phase 3: Social login
Google and GitHub via Passport; state parameter; link by verified email; unlink; providers enabled only when keys are present.
DoD: login with a mocked provider works in e2e; account linking rules tested (unverified provider email is never auto-linked); app starts with no provider keys.

### Phase 4: RBAC
Roles, permissions, `@Roles()` / `@RequirePermissions()`, seed, admin endpoints, role changes audited.
DoD: tests prove deny-by-default, forbidden vs unauthorized, privilege cannot be escalated by a non-admin, last-admin cannot be removed.

### Phase 5: Audit log and hardening
Audit events for all items in CLAUDE.md rule 9, secure headers review, log redaction, production config checks (refuse placeholders), dependency audit in CI.
DoD: `docs/SECURITY.md` with threat model (STRIDE-style) and an OWASP ASVS checklist marking what is met, partial or not covered.

### Phase 6: Angular app
Login, register, verify, forgot/reset, social buttons, profile and change password, route guards, permission directive, admin pages (users, roles, audit), interceptor that handles 401 with one refresh retry, accessible forms.
DoD: Playwright covers register-verify-login, reset password, admin role assignment; keyboard navigation works on forms.

### Phase 7: One-command run and docs
`docker compose up` runs everything including migrations and seed; README quick start; `docs/` guides: add an OAuth provider, add a permission, switch the mail provider, deploy notes.
DoD: a fresh clone reaches a working login in under 5 minutes following only the README (timed once, number reported honestly).

### Phase 8: CLI
`packages/cli`, published on npm as `create-auth-starter`. Interactive and flag mode: project name, which web app, which providers (Google/GitHub), mails to Mailpit or to an SMTP server, include admin UI. Copies the template, removes unselected features, writes `.env` from answers (never commits it), runs install. No network except package install.
DoD: `npx create-auth-starter my-app` produces a project that passes its own tests for each feature combination in a CI matrix. The mail choice changes no code of the apps, which a unit test checks, so the matrix covers the other choices. For a change that affects created projects, a pull request runs 5 of the 20 combinations, and `main` runs all of them after the merge.

### Phase 9: Polish
GitHub template repo settings, LICENSE (MIT), CONTRIBUTING, issue templates, screenshots, short demo GIF, comparison table (Auth.js, Better Auth, Keycloak, Supabase, Clerk, ASP.NET Identity) with fair trade-offs.
DoD: the comparison names its sources and says when another product is the better choice; the pictures are created by a script with made-up data; projects made by the CLI keep the license text and leave out what is only about the template.

### Phase 10: Theming
Colors, fonts, logo and app name each set in one place, light and dark mode with a choice for the user, a guide.
DoD: Playwright covers the choice, that it is applied without waiting for the app, the name and the logo, and the contrast of the colors in both modes; the web app works with the CSP of the production image; projects made by the CLI pass their tests.

### Phase 11: React web app
A second web app in `apps/web-react` with the pages and behavior of the Angular app: login, register, verify, forgot/reset, social buttons, profile, admin pages, route guards, theming.
- Session handling follows the same rules: no tokens in JavaScript, one refresh at a time across tabs, one retry after a 401, tabs ask the API again when the user changes, return addresses only inside the app.
- It uses the theme of phase 10, which moves to a place that both web apps read.
- Docker Compose and the production images work with either web app.
- The CLI asks for the web app (`--web angular` or `--web react`, Angular by default) and removes the other one with its dependencies.
- Guide: add the API and the React auth pages to an existing React app. It covers the shared origin, the CSP and the routes that mails link to.

DoD: the same Playwright tests pass against both web apps, including keyboard navigation and the CSP of the production image; unit tests cover the refresh and the guards; a test shows that the styles of the auth pages change nothing outside them; projects made by the CLI pass their own tests for each combination of web app, providers and admin pages.

### Phase 12: Instructions for AI assistants
`AGENTS.md` with the layout, commands, guides and security rules, also in created projects. `docs/ai-setup.md` for creating a project, which says what is not supported. `docs/add-feature.md` for a table with protected routes, tests and a page.
DoD: the steps of both guides were followed in a new project, and its own checks pass with the added feature; tests of the CLI check that the instructions name only commands, files and versions that exist in each feature combination.

### Phase 13: Look and templates of the mails
One design for all mails with the name, colors and logo of the web app, a dark variant for the mail programs that support it, templates that are a list of texts and links, a guide.
DoD: unit tests cover the escaping, the order of the parts in both versions, that a mail loads nothing from the web, and that name and colors are those of the web app; every kind of mail was looked at in Mailpit in light and dark mode; projects made by the CLI pass their tests.

### Phase 14: Projects without a web app
The CLI also offers "No web app" (`--web none`), for people who bring their own frontend, such as Vue or Svelte.
- The project has the API, the database, the mails and their tests. Nothing in it refers to a web app, theme or browser test that is not there. The question about the admin pages is left out, because they are part of the web apps.
- `docs/connect-a-frontend.md` covers one address for both, the cookies, the required header, the refresh of the session, the pages that mails and the social login open, and production.
- Not included: server-side rendering, where a server would also have to handle the cookies, ready-made pages for more frameworks, and a shared package for the browser code.

DoD: projects without a web app pass their own checks for each choice of providers, and start with Docker Compose; a test runs the client code of the guide, including one refresh at a time and one retry after a 401; the guide was followed once with a framework other than Angular and React, in a browser, with registration, verification, login, refresh, password reset and logout.

## 6. Later ideas (not committed)

TOTP MFA with recovery codes, passkeys (WebAuthn), more providers, API keys for machine clients, session list and remote logout, Prisma alternatives (TypeORM), other backend frameworks and pages for more frontend frameworks, which the CLI would then ask for, a TypeScript package with the browser code that the web apps share.

## 7. Testing and quality bar

- Unit tests for services; e2e for every endpoint against real Postgres.
- Every security rule in CLAUDE.md has at least one test.
- Coverage is reported but not used as a goal by itself.
- Any performance or timing claim must come from a measurement in the repo.
