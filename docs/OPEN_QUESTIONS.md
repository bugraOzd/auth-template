# Open questions

Decisions that are not settled yet. Each entry states what the code does today. Remove an entry once the answer is in `SPEC.md`.

## 1. Should a readiness check report the database?

`GET /api/health` only reports that the process is up. A separate readiness check could report whether the database is reachable. Keeping them apart means a short database outage does not restart healthy API containers.

**Today:** liveness only.

## 2. What happens when two tabs refresh at the same time?

Both tabs send the same refresh token. The first request rotates it. The second one looks exactly like a stolen token that is used again, so the family is revoked and the user has to log in again. The access token ends with it, so this shows at once.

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

## 6. Should a session have a maximum age?

Each rotation issues a token that is valid for another 7 days, so a session that is used every week never ends. An absolute limit would force a new login after, for example, 30 days.

**Today:** no absolute limit. Old rows in `RefreshToken` are not deleted yet either.

## 7. Should running without email verification stay possible?

With the setting on (the default), login refuses an unverified account with the same answer as a wrong password, so registering and then logging in no longer shows whether an address was free.

With the setting off, that gap is open by design: whoever registers an address and can then log in knows that it was free.

**Today:** the setting decides. Keep it on unless this does not matter for the application.

## 8. What if someone registers another person's address first?

Anyone can register an address they do not own and choose the password. The account cannot be used while it is unverified (with `REQUIRE_EMAIL_VERIFICATION` on), but the real owner may open the verification link. The account is then active with a password that the other person knows.

- **Option A:** keep the first password. The mails warn the owner not to open a link they did not ask for, and a second registration points to the password reset, which replaces the password and ends all sessions.
- **Option B:** let a second registration replace the password of an unverified account. The other person could do the same after the owner registered.
- **Option C:** ask for the password again on the verification page (phase 6). A verification link alone would then never activate an account with a password its owner does not know. This is stronger, but adds a step for everyone.

**Today:** option A. It depends on the owner reading the mail. This matters more for an account that gets a role later: only a verified email is required, not that the owner chose the password.

## 9. Should mails survive a crash?

Mails are sent in the API process after the response, with no retry. A crash or a failing mail server loses them. The user can ask for another one after 60 seconds. A normal shutdown waits for running sends. A table of outgoing mails with a worker would make this reliable.

**Today:** in process, one attempt. Failures are logged with an error code only.

## 10. Can someone keep replacing a user's reset link?

A new link makes the older one of the same type invalid. Whoever knows an address can ask for a new link every 60 seconds, so the owner has to use the latest mail quickly. Accepting several open links would avoid this, but leaves more valid tokens in mailboxes.

**Today:** only the latest link works. Requests are limited per IP and to one mail of each type per account in 60 seconds.

## 11. How does the web app learn which providers are on and linked? (needed in phase 6)

The login page should only show buttons for providers that have keys, and the profile page needs to know which providers are linked before it can offer to unlink them. No route returns either of them yet. The same goes for the user's own permissions, which the admin pages need to decide what to show.

- **Option A:** `GET /api/auth/providers` (public) for the enabled ones, and a list of linked providers and of permissions in `GET /api/auth/me`.
- **Option B:** configure the buttons in the web app. This can drift apart from the API.

Recommendation: A, together with the pages that use it.

**Today:** a provider without keys answers 404.

## 12. Is a verified Google email always enough to link an account?

Google verified the address at some point. For Gmail and Workspace addresses it also controls the mailbox. For other addresses, the mailbox may belong to someone else by now, for example after a domain was sold, while the old Google account still says "verified". Such a person could log in to the new owner's local account. Requiring a mail confirmation for those addresses would close this, but adds a step.

**Today:** linked, as `SPEC.md` requires. Every link is in the audit log, but the user gets no mail about it.

## 13. Should social login work when the API has its own domain?

The callback URL is built from `WEB_ORIGIN`, because the web app and the API are meant to share one origin (the dev proxy does the same). An API on, for example, `api.example.com` would need its own setting for the callback URL.

**Today:** the API must be reachable under `/api` on `WEB_ORIGIN`.

## 14. Are the Passport strategies maintained well enough?

`passport-google-oauth20` (2.0.0) and `passport-github2` (0.1.12) are widely used, but had no release for years. `passport-github2` also stops the process when GitHub sends an email list that is not JSON, which `github.provider.ts` works around. Both are small and sit behind `OAuthProviderConfig`, so another library could replace them without changes to the account logic.

**Today:** used as `SPEC.md` says. `pnpm audit` reported no known vulnerability when they were added.

## 15. How long are audit rows kept, and who can change them?

Rows contain IPs and user agents, which are personal data in many countries, and are never deleted. The database user of the API can also change and delete them, so an attacker who controls the API can hide what they did.

- **Retention:** a setting for the number of days, with a job that deletes older rows. The right number depends on the application.
- **Protection:** a separate database user for migrations, so that the API may only add and read rows, or a copy of the rows on another system.

**Today:** kept forever, protected only by the API having no route that changes them.

## 16. Which phase adds the OpenAPI docs?

`SPEC.md` lists `/api/docs`, off in production, but no phase contains it.

Recommendation: phase 7, together with the other docs.

**Today:** not built.

## 17. Should the cookies get the `__Secure-` name prefix?

Browsers accept a cookie with this prefix only over https. Without it, someone who can answer http requests for the domain or a subdomain could plant a cookie of the same name. HSTS prevents most of this after the first visit. ASVS 3.3.1 asks for the prefix at level 1. Local development over http would need other names, because not every browser accepts the prefix there.

Recommendation: add it, with the name depending on `COOKIE_SECURE`.

**Today:** no prefix.
