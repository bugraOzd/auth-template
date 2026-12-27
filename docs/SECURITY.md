# Security

What the API and the web app protect against, how, and what they do not cover.

This is a self-assessment by the author. Nobody independent has reviewed or tested this project. "Tested" means that an automated test in the repository checks it. Test files are in `apps/api/test` unless a path is given. `web:` stands for a unit test of the web app, and `browser:` for a file in `e2e/tests`.

## Reporting a vulnerability

Do not open a public issue. [Report it privately on GitHub](https://github.com/bugraOzd/auth-template/security/advisories/new), with the steps to reproduce it. One person maintains this project in their free time, so there is no promised response time, and no reward.

## What is protected

| Asset                 | Where it lives                                                                                                                                |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Passwords             | Only as argon2id hashes in PostgreSQL                                                                                                         |
| Sessions              | Access token (JWT, 15 minutes) and refresh token (random, 7 days) in httpOnly cookies. The database has the SHA-256 hash of the refresh token |
| Mail links            | Random tokens. The database has their SHA-256 hash                                                                                            |
| Personal data         | Email, display name, IP and user agent, in PostgreSQL                                                                                         |
| Permissions           | Roles in PostgreSQL, read on every request that needs one                                                                                     |
| Audit log             | Table `AuditLog` in the same database                                                                                                         |
| Configuration secrets | Environment variables: database URL, JWT secret, SMTP password, OAuth client secrets                                                          |

## Trust boundaries

1. **Browser to API.** Everything in a request is untrusted, including cookies, headers and the IP in forwarding headers, which is ignored unless `TRUST_PROXY_HOPS` says how many proxies to trust.
2. **Login provider to API.** The browser carries the callback, so `code` and `state` are untrusted. The profile is fetched from the provider over TLS and trusted for the account ID and the verified email.
3. **API to PostgreSQL and SMTP.** Trusted. Whoever can write to the database controls the application.
4. **Mailbox of the user.** Whoever can read it can reset the password.

**Assumed attackers:** anyone on the internet, a logged-in user who wants more rights, someone who copied a cookie, and someone with a read-only copy of the database. **Not covered:** an attacker with write access to the database, the server or the user's device.

## Threat model

### Spoofing: pretending to be someone else

| Threat                                                      | Defense                                                                                                                                                        | Tested in                              | What remains                                                                            |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | --------------------------------------------------------------------------------------- |
| Guessing passwords                                          | 10 attempts per minute, IP and route. Policy of 10 to 128 characters and a common-password list                                                                | `protection`, `auth`                   | Guessing from many IPs is not slowed down. The list has only 78 entries                 |
| Using a stolen refresh token                                | Rotation. Using an old token again ends the whole session                                                                                                      | `session`                              | A thief who refreshes first has the session until the owner's next refresh              |
| Using a copied access token                                 | 15 minutes at most, and it ends with its session                                                                                                               | `session`, `access-control`            | It works while the session lives. Tokens are not bound to a device                      |
| Forging a token                                             | HS256 only, issuer and expiry checked, secret of at least 32 characters. Production refuses the placeholder and secrets with fewer than 8 different characters | `session`, `src/config/config.spec.ts` | The check cannot tell whether a secret is really random                                 |
| Cross-site request forgery                                  | `SameSite=Lax`, and a header that a form on another site cannot send                                                                                           | `protection`, `access-control`         |                                                                                         |
| Forged or mixed-up social login                             | `state` and PKCE in a cookie that is limited to the callback of one provider                                                                                   | `oauth`                                |                                                                                         |
| Taking over an account through an unverified provider email | Never linked                                                                                                                                                   | `oauth`                                | The provider is trusted when it says "verified"                                         |
| Registering someone else's address first                    | The account is unusable until verified. Social login removes the first password                                                                                | `oauth`, `email-verification`          | The owner could open the link of a registration they did not make, see [open questions] |

### Tampering: changing data

| Threat                                      | Defense                                                                                                                             | Tested in                                  | What remains                                      |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ | ------------------------------------------------- |
| Setting fields that are not meant to be set | Every body and query is checked against a schema that rejects unknown fields                                                        | `auth`, `admin`                            |                                                   |
| SQL injection                               | Prisma. The only raw statements take locks and pass values as parameters                                                            |                                            | No test of its own                                |
| HTML in mails                               | Values are escaped                                                                                                                  | `password`, `src/mail/render-mail.spec.ts` |                                                   |
| A vulnerable or replaced package            | Exact versions and a lockfile, install scripts blocked, `pnpm audit` for every pull request and weekly, CI actions pinned by commit | `.github/workflows/audit.yml`              | Advisories are only found once they are published |

### Repudiation: denying an action

| Threat                             | Defense                                                                                               | Tested in                  | What remains                                                 |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------- | ------------------------------------------------------------ |
| Denying a login or an admin action | Audit rows with user, IP, user agent and time. Rows about changes are written in the same transaction | `auth`, `admin`, `session` | Behind a proxy, `TRUST_PROXY_HOPS` must be right             |
| Hiding tracks                      | No route changes or deletes audit rows                                                                |                            | The database user of the API can. There is no copy elsewhere |

### Information disclosure

| Threat                                | Defense                                                                                             | Tested in                                                          | What remains                                                                                                               |
| ------------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| Finding out who has an account        | Same answers. Login and registration hash either way, and mails are sent after the response         | `auth`, `password`, `email-verification`                           | Response times are not measured. With `REQUIRE_EMAIL_VERIFICATION=false`, a free address is recognizable                   |
| Reading a copy of the database        | Passwords as argon2id, tokens only as hashes                                                        | `auth`, `session`, `password`                                      | Emails, names and IPs are not encrypted                                                                                    |
| Secrets or emails in logs             | Code logs error codes, not messages. A logger masks what looks like a secret or an email            | `src/common/redact.spec.ts`, `protection`, `password`, `oauth`     | Patterns do not catch everything, for example names. An exception that crashes the process is printed by Node.js, unmasked |
| Details in error answers              | Unexpected errors answer "Internal server error"                                                    | `protection`                                                       |                                                                                                                            |
| Copies in caches                      | `Cache-Control: no-store` on every answer                                                           | `protection`                                                       |                                                                                                                            |
| Tokens in URLs                        | Mail links carry the token after `#`, which is not sent to servers                                  | `email-verification`                                               | The provider's one-time `code` and `state` are in the callback URL, as OAuth requires                                      |
| Reading traffic                       | Secure cookies and an https web origin are mandatory in production, HSTS header, mail only with TLS | `src/config/config.spec.ts`, `src/mail/smtp-mail.provider.spec.ts` | TLS itself is up to the deployment. TLS to the database is not checked                                                     |
| Learning the routes from the API docs | Off in production by default. When they are on, they need no login                                  | `api-docs`, `src/config/config.spec.ts`                            | The code of the template is public, so hiding the docs does not protect a route. The guards do                             |

### Denial of service

| Threat                               | Defense                                                                                 | Tested in                        | What remains                                                             |
| ------------------------------------ | --------------------------------------------------------------------------------------- | -------------------------------- | ------------------------------------------------------------------------ |
| Many expensive requests              | Rate limits, bounded password length and page size, 100 KB body limit (Express default) | `protection`, `admin`            | Limits are per process and per IP. No defense against distributed floods |
| Filling a mailbox                    | One mail of each kind per account and minute                                            | `password`, `email-verification` |                                                                          |
| Locking out a user                   | No account lockout, so nobody can cause one                                             |                                  | See "Guessing passwords" for the other side of this                      |
| A provider or mail server that hangs | Timeouts. Mails are sent in the background                                              | `oauth`, `password`              | A lost mail is not sent again                                            |
| Filling the audit log                | Rate limits                                                                             |                                  | Rows are never deleted, see [open questions]                             |

### Elevation of privilege

| Threat                                 | Defense                                                                                                     | Tested in                       | What remains                                 |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------- | -------------------------------------------- |
| A route without a check                | Global guard: every route needs a session unless it is marked public. A test lists who can reach each route | `protection`, `route-inventory` |                                              |
| Giving oneself more rights             | Nobody can hand out, take away or act on more than they have. Refusals are in the audit log                 | `admin`, `access-control`       |                                              |
| Keeping rights after they were removed | Permissions and the session are read from the database on each request                                      | `access-control`                | A request that is already running may finish |
| Removing the last admin                | Refused, also when two requests run at the same time                                                        | `last-admin`                    |                                              |

### The web app

| Threat                                            | Defense                                                                                             | Tested in                           | What remains                                                                                                                                                                       |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A script in the page steals the tokens            | They are in httpOnly cookies. The app stores only the color scheme                                  | `browser: account`                  | A script that runs in the page can still send requests as the user. The Content-Security-Policy of the production image allows no foreign scripts and no requests to other origins |
| Text from users or the API runs as HTML           | The framework escapes it. The code never writes HTML itself                                         |                                     | No test of its own                                                                                                                                                                 |
| A link that leads to another site after the login | Only paths inside the app are accepted as `returnUrl`                                               | `web: guards`                       |                                                                                                                                                                                    |
| A link that shows a made-up message               | Error codes in the address choose between fixed texts. Notices are not in the address               | `web: pages`                        |                                                                                                                                                                                    |
| A mail link in the history or in a copied address | The token is removed from the address at once                                                       | `web: pages`, `browser: account`    | Until then, a browser extension or history sync can see it                                                                                                                         |
| A mail scanner that opens the verification link   | The page waits for a click                                                                          | `web: pages`                        | A scanner that also clicks                                                                                                                                                         |
| Showing one user while acting as another          | When someone logs in or out, all other tabs close the pages that need a login and ask the API again | `web: tab-sync`, `browser: session` | What your own code keeps outside those pages stays until you remove it                                                                                                             |
| Seeing a page without the permission              | Guards and hidden links are for convenience. The API refuses the data                               | `web: guards`, `access-control`     | The code of the pages can be downloaded by anyone. It contains no data                                                                                                             |

## Defense against password guessing

- Routes that take a password or cause a mail: 10 requests per minute, per IP and route (`CREDENTIALS_LIMIT` in `auth.decorators.ts`). Other routes: 100 (`app.module.ts`). Health has no limit.
- Accounts are never locked, because anyone could then lock out anyone else.
- Counters are in the memory of each process. With several instances, the real limit is a multiple.
- Behind proxies, the API needs `TRUST_PROXY_HOPS` to find the address of the client (`protection`). **With the default of 0, all users behind a proxy share one limit. With a number that is too high, clients can invent an address.** See [deployment](deployment.md#3-check-the-client-addresses).

## Sessions

- A session ends after 7 days without a refresh, on logout, when a refresh token is used twice, on a password reset, when the user is deactivated, and, for the user's other sessions, on a password change.
- There is no maximum age and no limit on the number of sessions.
- A session here is independent of the one at the login provider. Logging out there does not end it.
- Every request that needs a session checks in the database that it still exists. This costs one query per request. The alternative was to trust the token alone, which kept a copied token working for up to 15 minutes after logout.

Ways to log in: password and social login. All of them refuse an inactive user and need a verified email (for the password, unless `REQUIRE_EMAIL_VERIFICATION` is off). All count as one factor, whatever the provider did.

## What is logged

**Audit log** (table `AuditLog`, read with `audit:read`, times in UTC, kept forever):

| Event                                                                              | When                                                                          |
| ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `login_success`, `login_failure`                                                   | Password and social login. Failures have a reason                             |
| `logout`                                                                           | A session was ended by its user                                               |
| `refresh_token_reuse`                                                              | An old refresh token was used again                                           |
| `email_verified`                                                                   | By mail link, reset or social login                                           |
| `password_reset`, `password_change`, `password_change_failure`, `password_removed` |                                                                               |
| `oauth_linked`, `oauth_unlinked`                                                   |                                                                               |
| `role_created`, `role_permissions_changed`, `user_roles_changed`                   | Including the first admin, by the seed                                        |
| `user_activated`, `user_deactivated`                                               |                                                                               |
| `access_denied`                                                                    | A logged-in user got a 403. Has the method and the route pattern, not the URL |

**Not in the audit log:** registrations, requests for a reset link, normal refreshes, requests stopped by a rate limit, by validation or by the missing `X-Requested-With` header, and reading data.

**Console:** start-up messages, failed background tasks (error code only) and unexpected errors with their stack, masked. Plain text, not JSON.

**The log of PostgreSQL** is not masked. When a unique value is taken, PostgreSQL by default logs the value. Registering a taken email avoids this error. A first social login can still cause it, when another request creates an account with the same email at the same moment. Then the email is in that log.

## Response headers

Every answer of the API has these, also errors. Only the API docs differ, see below:

| Header                                                                                 | Value                                                                              | Why                                                                                         |
| -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `Content-Security-Policy`                                                              | `default-src 'none'`, the same for `base-uri`, `form-action` and `frame-ancestors` | The API sends JSON and redirects, so a browser has nothing to load                          |
| `X-Frame-Options`                                                                      | `DENY`                                                                             | The same for old browsers                                                                   |
| `Cache-Control`                                                                        | `no-store`                                                                         | Answers contain personal data                                                               |
| `Strict-Transport-Security`                                                            | One year, with subdomains                                                          | Browsers use https only. **Applies to all subdomains of the API's host.** Ignored over http |
| `X-Content-Type-Options`, `Referrer-Policy`, `Cross-Origin-Resource-Policy` and others | helmet defaults                                                                    |                                                                                             |

The API docs at `/api/docs` have a wider `Content-Security-Policy`, because they are a page: scripts, styles, images and requests from the API itself, plus inline styles and `data:` images. Inline scripts stay blocked (`api-docs`).

The production image of the web app sends its own headers with every file (`nginx.conf.template`):

| Header                                                                                                                       | Value                                                                                                                                       | Why                                                                                                                                                                         |
| ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Content-Security-Policy`                                                                                                    | Scripts, styles, requests, forms and fonts only from the same origin, images also from `data:`, no frames. With Angular, styles also inline | A script that gets into the page cannot load more code or send data to another origin with a request. Angular adds the styles of its components to the page. React does not |
| `Strict-Transport-Security`                                                                                                  | One year, with subdomains                                                                                                                   | As for the API                                                                                                                                                              |
| `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy` | `DENY`, `nosniff`, `no-referrer`, `same-origin`, `same-origin`                                                                              |                                                                                                                                                                             |

CI checks that the policy is sent, and runs the browser tests against this image, so the app works with it. `browser: web-server` checks that the policy blocks an inline script and nothing that the pages for guests need. The development server sends none of these headers.

## Vulnerable dependencies

`pnpm audit` runs for every pull request, for every push to `main` and every Monday. It fails for advisories of moderate severity or higher, including development dependencies.

- **High or critical:** fix within 7 days.
- **Moderate:** fix within 30 days.
- **Low:** with the next regular update.

A fix is an update, or an entry under `overrides` in `pnpm-workspace.yaml` with the advisory ID when the package that pins the old version has no update. These time frames are a goal for this repository. A project made from the template needs its own.

## OWASP ASVS 5.0.0

Requirement numbers are those of [ASVS 5.0.0](https://github.com/OWASP/ASVS/tree/v5.0.0_release/5.0). The descriptions are shortened, the original text is what counts. The first table has all 70 requirements of level 1. The second has level 2 for the chapters this project is about. Everything else was not assessed. **This is not a claim of conformance:** level 1 has open points.

- **Met:** done for the API.
- **Partial:** something is missing, as described.
- **Not covered:** not done, or up to the deployment.
- **n/a:** the API has nothing this applies to.

### Level 1

| Requirement                               | Status      | Notes                                                                                                                                                                                  |
| ----------------------------------------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1.2.1 Output encoding                     | Met         | JSON by Express, mails escaped (`password`)                                                                                                                                            |
| 1.2.2 Building URLs                       | Met         | From `WEB_ORIGIN` (http or https only), base64url tokens and fixed error codes                                                                                                         |
| 1.2.3 JSON injection                      | Met         | Only `JSON.stringify`                                                                                                                                                                  |
| 1.2.4 SQL injection                       | Met         | Prisma, parameters in raw statements. No test of its own                                                                                                                               |
| 1.2.5 OS commands                         | n/a         | None                                                                                                                                                                                   |
| 1.3.1 HTML input                          | n/a         | None accepted                                                                                                                                                                          |
| 1.3.2 No `eval`                           | Met         |                                                                                                                                                                                        |
| 1.5.1 XML parsers                         | n/a         | None                                                                                                                                                                                   |
| 2.1.1 Documented input rules              | Partial     | The API docs show the rules from the schemas (`api-docs`), but not all of them, for example the check for an email address                                                             |
| 2.2.1 Input validation                    | Met         | Strict schemas (`auth`, `admin`)                                                                                                                                                       |
| 2.2.2 Validation on the server            | Met         |                                                                                                                                                                                        |
| 2.3.1 Steps in order                      | Met         | Verification before login, links work once (`email-verification`, `password`)                                                                                                          |
| 3.2.1 Content in the wrong context        | Met         | CSP and `nosniff` (`protection`)                                                                                                                                                       |
| 3.2.2 Safe rendering of text              | Met         | The framework escapes text, and the code never writes HTML itself. No test of its own                                                                                                  |
| 3.3.1 Secure cookies with name prefix     | Partial     | `Secure` is set (`session`), but the names have no `__Secure-` prefix                                                                                                                  |
| 3.4.1 HSTS                                | Met         | API (`protection`) and production image of the web app                                                                                                                                 |
| 3.4.2 CORS                                | Met         | One fixed origin (`protection`)                                                                                                                                                        |
| 3.5.1 CSRF                                | Met         | Custom header (`protection`, `access-control`)                                                                                                                                         |
| 3.5.2 No way around the preflight         | Met         | The same header is required on every state-changing request                                                                                                                            |
| 3.5.3 Safe methods change nothing         | Met         | Exception: the OAuth callback is a GET that logs in, protected by `state` and PKCE                                                                                                     |
| 4.1.1 Content type with charset           | Met         | `protection`                                                                                                                                                                           |
| 4.4.1 WebSocket over TLS                  | n/a         | None                                                                                                                                                                                   |
| 5.2.1, 5.2.2, 5.3.1, 5.3.2 Files          | n/a         | None accepted                                                                                                                                                                          |
| 6.1.1 Documented brute-force defense      | Met         | See above                                                                                                                                                                              |
| 6.2.1 At least 8 characters               | Met         | 10                                                                                                                                                                                     |
| 6.2.2, 6.2.3 Password change              | Met         | Needs the current password (`password`)                                                                                                                                                |
| 6.2.4 Check against 3000 common passwords | Partial     | 78 entries                                                                                                                                                                             |
| 6.2.5 No composition rules                | Met         |                                                                                                                                                                                        |
| 6.2.6, 6.2.7 Password fields, pasting     | Met         | `type=password` with an option to show it. Pasting and password managers are not blocked                                                                                               |
| 6.2.8 Password used as entered            | Met         | No trimming or shortening                                                                                                                                                              |
| 6.3.1 Brute-force defense works           | Partial     | Per IP and process. Behind a proxy only with the right `TRUST_PROXY_HOPS`                                                                                                              |
| 6.3.2 No default accounts                 | Met         | The seed creates an admin without a password, only if configured (`seed`)                                                                                                              |
| 6.4.1 Activation codes                    | Met         | Random, expire, work once (`email-verification`)                                                                                                                                       |
| 6.4.2 No secret questions                 | Met         |                                                                                                                                                                                        |
| 7.2.1 Sessions checked on the server      | Met         |                                                                                                                                                                                        |
| 7.2.2 Generated session tokens            | Met         |                                                                                                                                                                                        |
| 7.2.3 Random tokens                       | Met         | 32 bytes (`session`)                                                                                                                                                                   |
| 7.2.4 New session at login, old one ended | Partial     | New one, yes. Logging in again does not end an earlier session of the same browser                                                                                                     |
| 7.4.1 No use after logout                 | Met         | Both tokens (`session`, `access-control`)                                                                                                                                              |
| 7.4.2 Sessions end with deactivation      | Met         | `admin`                                                                                                                                                                                |
| 8.1.1 Documented access rules             | Met         | README, "Roles and permissions"                                                                                                                                                        |
| 8.2.1 Access to functions                 | Met         | `access-control`, `route-inventory`                                                                                                                                                    |
| 8.2.2 Access to data                      | Met         | Users act on their own account, admins only within their rights (`admin`)                                                                                                              |
| 8.3.1 Enforced on the server              | Met         |                                                                                                                                                                                        |
| 9.1.1 Signature checked                   | Met         | `session`                                                                                                                                                                              |
| 9.1.2 Allowed algorithms                  | Met         | HS256 only (`session`)                                                                                                                                                                 |
| 9.1.3 Trusted keys                        | Met         | From the configuration only                                                                                                                                                            |
| 9.2.1 Expiry checked                      | Met         | `session`                                                                                                                                                                              |
| 10.4.1 to 10.4.5 Authorization server     | n/a         | This is an OAuth client, not a server                                                                                                                                                  |
| 11.3.1, 11.3.2 Ciphers                    | n/a         | The API encrypts nothing itself                                                                                                                                                        |
| 11.4.1 Hash functions                     | Met         | SHA-256, HMAC-SHA-256, argon2id                                                                                                                                                        |
| 12.1.1, 12.2.1, 12.2.2 TLS                | Not covered | Up to the deployment                                                                                                                                                                   |
| 13.4.1 No source control metadata         | Met         | `.git` is excluded from the images                                                                                                                                                     |
| 14.2.1 No sensitive data in URLs          | Met         | Exception: `code` and `state` of OAuth                                                                                                                                                 |
| 14.3.1 Client storage cleared             | Partial     | Cookies are cleared, only the choice of light or dark mode is stored, and all tabs forget the user (`browser: session`). If the server cannot be reached, the logout fails and says so |
| 15.1.1 Time frames for updates            | Met         | See "Vulnerable dependencies"                                                                                                                                                          |
| 15.2.1 Components within them             | Met         | Checked by `pnpm audit`                                                                                                                                                                |
| 15.3.1 Only the needed fields             | Met         | Users without the password hash (`auth`, `admin`)                                                                                                                                      |

### Level 2, chapters 6 to 10 and 16

| Requirement                                             | Status      | Notes                                                                                                                  |
| ------------------------------------------------------- | ----------- | ---------------------------------------------------------------------------------------------------------------------- |
| 6.1.2, 6.2.11 Context-specific words                    | Not covered |                                                                                                                        |
| 6.1.3, 6.3.4 All ways to log in                         | Met         | See "Sessions" (`auth`, `oauth`)                                                                                       |
| 6.2.9 At least 64 characters allowed                    | Met         | 128                                                                                                                    |
| 6.2.10 No forced password change                        | Met         |                                                                                                                        |
| 6.2.12 Breached passwords                               | Not covered |                                                                                                                        |
| 6.3.3 Multi-factor authentication                       | Not covered | Not planned                                                                                                            |
| 6.4.3 Secure password reset                             | Met         | `password`                                                                                                             |
| 6.4.4 Lost factor                                       | n/a         | No second factor                                                                                                       |
| 6.5.1 to 6.5.4 Codes: once, hashed, random, long enough | Met         | Applied to mail links                                                                                                  |
| 6.5.5 Lifetime of codes                                 | Partial     | Reset links work for 30 minutes and verification links for 24 hours. The requirement allows 10 minutes for login codes |
| 6.6.1 to 6.6.3 Codes by phone or push                   | n/a         | None                                                                                                                   |
| 6.8.1 Identity per provider                             | Met         | Provider and its account ID (`oauth`)                                                                                  |
| 6.8.2, 6.8.3 Signed assertions                          | n/a         | The profile is fetched, no ID token or SAML                                                                            |
| 6.8.4 Strength of the provider's login                  | Partial     | Not checked. Counts as one factor                                                                                      |
| 7.1.1 Documented lifetimes                              | Partial     | Documented above, without a maximum age                                                                                |
| 7.1.2 Documented number of sessions                     | Met         | No limit                                                                                                               |
| 7.1.3, 7.6.1 Sessions with providers                    | Met         | Independent, as documented above                                                                                       |
| 7.3.1 Inactivity timeout                                | Met         | 7 days (`session`)                                                                                                     |
| 7.3.2 Maximum session lifetime                          | Not covered | See [open questions]                                                                                                   |
| 7.4.3 End other sessions after a change                 | Partial     | Password change and reset, yes (`password`). Unlinking a provider, no                                                  |
| 7.4.4 Visible logout                                    | Met         | On every page (`browser: session`)                                                                                     |
| 7.4.5 Admins can end sessions                           | Partial     | Only by deactivating the user                                                                                          |
| 7.5.1 Log in again before sensitive changes             | Partial     | For the password. Not for unlinking. The email cannot be changed                                                       |
| 7.5.2 Users see and end their sessions                  | Not covered | Not built                                                                                                              |
| 7.6.2 No session without an action                      | Partial     | Another site can send a browser to the login of a provider, and the provider may not ask                               |
| 8.1.2, 8.2.3 Access to fields                           | Met         | Fixed fields per route, unknown ones rejected (`admin`)                                                                |
| 8.4.1 Tenants                                           | n/a         |                                                                                                                        |
| 9.2.2 Type of token                                     | Partial     | Only access tokens are JWTs, but they carry no type                                                                    |
| 9.2.3 Audience                                          | Partial     | The issuer is checked, there is no `aud` claim                                                                         |
| 9.2.4 Several audiences                                 | n/a         | One                                                                                                                    |
| 10.1.1 Tokens only where needed                         | Met         | Provider tokens are not stored or logged (`oauth`)                                                                     |
| 10.1.2, 10.2.1 Callback bound to the browser            | Met         | `state` and PKCE (`oauth`)                                                                                             |
| 10.2.2 Mix-up of providers                              | Met         | Own callback URL and cookie for each                                                                                   |
| 10.3 to 10.7 Other OAuth roles, OpenID Connect          | n/a         | No ID tokens are used                                                                                                  |
| 16.1.1 Log inventory                                    | Partial     | Above, without a retention time                                                                                        |
| 16.2.1 Who, what, when, where                           | Met         | Audit log                                                                                                              |
| 16.2.2 Time zone                                        | Partial     | Audit log in UTC. The console uses the local time of the server                                                        |
| 16.2.3 Only documented logs                             | Met         |                                                                                                                        |
| 16.2.4 Common format                                    | Partial     | The console is plain text                                                                                              |
| 16.2.5 Sensitive data in logs                           | Met         | Within the limits described above                                                                                      |
| 16.3.1 Authentication events                            | Partial     | Not registrations and refreshes                                                                                        |
| 16.3.2 Refused access                                   | Met         | `access-control`                                                                                                       |
| 16.3.3 Attempts to get around controls                  | Partial     | Token reuse and refused access, not rate limits or validation                                                          |
| 16.3.4 Unexpected errors                                | Met         | `protection`                                                                                                           |
| 16.4.1 Log injection                                    | Partial     | Audit rows are safe. Line breaks in console messages are not escaped                                                   |
| 16.4.2 Logs cannot be changed                           | Partial     | Reading needs `audit:read`. The database user of the API could change rows                                             |
| 16.4.3 Copy on another system                           | Not covered |                                                                                                                        |
| 16.5.1 Generic error messages                           | Met         | `protection`                                                                                                           |
| 16.5.2 Failing external services                        | Met         | Mail server and providers (`password`, `oauth`)                                                                        |
| 16.5.3 Fail closed                                      | Met         | An error in a guard refuses the request                                                                                |

[open questions]: OPEN_QUESTIONS.md
