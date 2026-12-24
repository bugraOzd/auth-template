# Open questions

Decisions that are not settled yet. Each entry states what the code does today. Remove an entry once the answer is in `SPEC.md`.

## 1. Should a readiness check report the database?

`GET /api/health` only reports that the process is up. A separate readiness check could report whether the database is reachable. Keeping them apart means a short database outage does not restart healthy API containers.

**Today:** liveness only.

## 2. What happens when two tabs refresh at the same time?

Both tabs send the same refresh token. The first request rotates it. The second one looks exactly like a stolen token that is used again, so the family is revoked and the user has to log in again.

- **Option A:** keep strict revocation and let the web app make sure only one tab refreshes (phase 6, for example with the Web Locks API).
- **Option B:** accept the previous token for a few seconds after rotation. This also gives a thief those seconds.

**Today:** strict revocation, no grace period.

## 3. How does the API learn the client IP behind a proxy?

Rate limits, audit rows and refresh tokens use the IP of the TCP connection. Behind a reverse proxy, that is the proxy, so all users share one rate limit and the recorded IP is useless. This includes the Angular dev proxy. Trusting `X-Forwarded-For` without knowing the proxy would let any client choose its own IP and avoid the limit.

**Today:** forwarding headers are ignored. A deployment behind a proxy needs a setting for Express `trust proxy` first.

## 4. Where are rate limits counted when the API runs more than once?

Counters live in the memory of each process. With several instances, the real limit is up to the configured limit times the number of instances, and a restart resets it. A shared store such as Redis would fix this but adds a service to run.

**Today:** in memory, meant for a single instance.

## 5. Should failed logins also be limited per account?

The limit is per IP. Guessing one account's password from many IPs is not slowed down. A limit per account would do that, but lets anyone lock a user out by failing on purpose.

**Today:** per IP only. Failures are in the audit log.

## 6. Should an access token stop working as soon as its session is revoked?

The auth guard checks only the token. After logout, detected reuse or deactivation, a copied access token still passes the guard until it expires, at most 15 minutes later. `GET /api/auth/me` does refuse inactive users, because it loads the user. Checking the session on every request would close the gap at the cost of one query per request.

**Today:** no check per request.

## 7. Should a session have a maximum age?

Each rotation issues a token that is valid for another 7 days, so a session that is used every week never ends. An absolute limit would force a new login after, for example, 30 days.

**Today:** no absolute limit. Old rows in `RefreshToken` are not deleted yet either.

## 8. Registering and then logging in reveals whether an email was free (phase 2)

Register answers the same for a new and a taken email. But someone who registers an address with their own password and can then log in knows that the address was free, and a failed login means it was taken. Neither endpoint leaks this alone.

Phase 2 can close the gap: with `REQUIRE_EMAIL_VERIFICATION` on, login must refuse an unverified account with the same answer as a wrong password, or the gap stays open. Telling the user "verify your email first" would leak it again. With the setting off, the gap remains.

**Today:** open. `REQUIRE_EMAIL_VERIFICATION` has no effect yet.
