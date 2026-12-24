# Open questions

Decisions that are not settled yet. Remove an entry once the answer is in `SPEC.md`.

## 1. Which path does the refresh cookie use? (needed in phase 1)

`CLAUDE.md` rule 7 limits the refresh cookie to the refresh endpoint. The API serves `POST /auth/refresh`, but in development the browser calls it as `/api/auth/refresh`, because the web server forwards `/api/*` to the API and removes the prefix. The browser compares the cookie path with the URL it sees, so a cookie with `Path=/auth/refresh` would never be sent.

- **Option A:** give the API a global `/api` prefix, so the path is the same everywhere. This changes every path in `SPEC.md` section 4, including `/health`.
- **Option B:** keep the API paths and make the cookie path configurable.

Recommendation: A. The cookie path then cannot be misconfigured per environment. The cost is a longer URL.

Logout also needs a decision: a cookie limited to the refresh path is not sent to `/auth/logout`, so logout cannot read it to revoke the token family. The access token could carry the family id instead.

## 2. Where does `/health` check the database? (needed in phase 1)

`/health` only reports that the process is up. Once Prisma is added, a separate readiness check could report whether the database is reachable. Keeping them apart means a short database outage does not restart healthy API containers.
