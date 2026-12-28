# Connect a frontend

The API is plain HTTP with JSON and cookies, so any frontend that runs in the browser can use it. This guide has what the frontend has to do, whatever framework it is made with.

It was tried with one small app: Vue 3.5, Vue Router 5.7 and Vite 8.4. Registration, verification, login, refresh with two tabs, password reset and logout worked in Chromium, on the dev server and with the files and policy delivered by Caddy [as below](#6-put-it-on-a-server), without TLS. The social login was not part of that.

It does not cover server-side rendering, as in Next.js or Nuxt: there, a server would also have to pass on the cookies and handle new ones. It does not cover mobile apps either.

## 1. Use one address for both

The browser has to see the frontend and the API at the same address. The session is in cookies with `SameSite=Lax`, the links in mails and the social login lead to that address, and the API allows no other origin. So the frontend sends requests to `/api` on its own address, and a proxy passes them on.

In development, the dev server does this. With Vite, which many frameworks use:

```ts
// vite.config.ts
export default defineConfig({
  server: {
    port: 4200,
    strictPort: true,
    proxy: { '/api': 'http://localhost:3000' },
  },
});
```

`WEB_ORIGIN` in `.env` has to be the address of the frontend. It is `http://localhost:4200` at first. If you use another port, change it there. Then start the API, also after each change of `.env`:

```bash
docker compose up --wait api
```

In production, the server in front does the same, see [below](#6-put-it-on-a-server).

## 2. Send requests

- **Cookies:** the browser stores and sends them by itself. They are httpOnly, so JavaScript cannot read them. Do not look for a token in the answers, and do not add an `Authorization` header.
- **`X-Requested-With`:** needed with any value on every request that changes something. Without it, the API answers 403. It protects against forged requests from other sites.
- **Bodies** are JSON with `Content-Type: application/json`. Unknown fields are refused with a 400.
- **Errors** have a `message`: a text, or a list of texts when a field is not valid. A 429 means too many attempts. Tell the user to wait a minute.
- **A 401** means that the access token has expired, which happens after 15 minutes, or that nobody is logged in. Refresh the session and send the request once more. If the refresh also answers 401, the user has to log in again. A 401 of the login itself means a wrong email address or password.

**Never send the same refresh token twice.** The API takes that for a theft and ends the session. All requests of a page have to wait for one refresh, and so do all tabs, because they share the cookies.

This file does all of that. It needs no framework and no package:

```ts
// auth-client.ts
export class ApiError extends Error {
  /** 0 if there was no answer. */
  readonly status: number;
  readonly messages: string[];

  constructor(status: number, body?: unknown) {
    super(`The API answered ${String(status)}`);
    this.status = status;
    const message = (body as { message?: unknown } | null | undefined)?.message;
    this.messages = [message].flat().filter((text) => typeof text === 'string');
  }
}

/** Only paths of the own API. The header against CSRF is for no other address. */
type ApiPath = `/api/${string}`;

/** Sends a request. After a 401, refreshes the session and sends it once more. */
export async function request<T>(method: string, path: ApiPath, body?: object): Promise<T> {
  // The answer replaces the refresh token, so no refresh may run at the same time.
  const replacesSession = path === '/api/auth/change-password';
  const attempt = () =>
    replacesSession
      ? withSessionLock(() => send<T>(method, path, body))
      : send<T>(method, path, body);
  try {
    return await attempt();
  } catch (error) {
    // At the login, a 401 means a wrong password.
    if (!isUnauthorized(error) || path === '/api/auth/login') throw error;
    if (!(await refresh())) throw error;
    return attempt();
  }
}

async function send<T>(method: string, path: ApiPath, body?: object): Promise<T> {
  const headers: Record<string, string> = { 'X-Requested-With': 'XMLHttpRequest' };
  if (body) headers['Content-Type'] = 'application/json';
  let response: Response;
  let text: string;
  try {
    response = await fetch(path, { method, headers, body: body && JSON.stringify(body) });
    text = await response.text();
  } catch {
    throw new ApiError(0);
  }
  let answer: unknown = null;
  try {
    answer = JSON.parse(text);
  } catch {
    // Some answers have no content, and the error page of a proxy is not JSON.
  }
  if (!response.ok) throw new ApiError(response.status, answer);
  return answer as T;
}

const isUnauthorized = (error: unknown) => error instanceof ApiError && error.status === 401;

/** One task at a time in all tabs. Browsers offer locks only on https and localhost. */
function withSessionLock<T>(task: () => Promise<T>): Promise<T> {
  if (!('locks' in navigator)) return task();
  return navigator.locks.request('auth-session', task);
}

let running: Promise<boolean> | null = null;

/** False when the session has ended. Rejects when that is unknown, for example without a network. */
function refresh(): Promise<boolean> {
  running ??= withSessionLock(async () => {
    // Another tab may have refreshed while this one waited.
    if (await isAccepted(send('GET', '/api/auth/me'))) return true;
    return isAccepted(send('POST', '/api/auth/refresh'));
  }).finally(() => {
    running = null;
  });
  return running;
}

async function isAccepted(answer: Promise<unknown>): Promise<boolean> {
  try {
    await answer;
    return true;
  } catch (error) {
    if (isUnauthorized(error)) return false;
    throw error;
  }
}
```

The [list of routes](../README.md#api) has all bodies and answers. With the API running, http://localhost:3000/api/docs shows the same with examples, and http://localhost:3000/api/docs-json is the OpenAPI document for tools.

## 3. Know who is logged in

`GET /api/auth/me` returns the user with their `permissions`, or 401 for a guest. Ask at the start of the app and after a login:

```ts
import { ApiError, request } from './auth-client';

interface User {
  id: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  hasPassword: boolean;
  linkedProviders: string[];
  permissions: string[];
}

/** Null for a guest. Rejects when the API cannot be reached, which says nothing about the user. */
export async function currentUser(): Promise<User | null> {
  try {
    return await request<User>('GET', '/api/auth/me');
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}
```

- **Permissions** only decide what to show. The API checks every request.
- **Any request can end in a 401** when the session is over. Forget the user then, and ask for a login.
- **Other tabs** still show the previous user after someone logs in or out. Tell them, for example with a `BroadcastChannel`, and let them ask the API again.
- **Do not store the user** in `localStorage`. After a logout on a shared computer, it would still be there.

## 4. Build the pages

These addresses are fixed, because the API sends people there:

| Page               | Who opens it                              | What it does                                                                        |
| ------------------ | ----------------------------------------- | ----------------------------------------------------------------------------------- |
| `/verify-email`    | The link in the mail after a registration | `POST /api/auth/verify-email` with `token`, **after a click**                       |
| `/reset-password`  | The link in the mail for a new password   | Asks for the new password. `POST /api/auth/reset-password` with `token`, `password` |
| `/forgot-password` | A link in some mails, and your login page | `POST /api/auth/forgot-password` with `email`                                       |
| `/login`           | The social login, if it fails             | `POST /api/auth/login` with `email`, `password`. Shows a text for `?error=`         |
| `/`                | The social login, if it works             | Your app                                                                            |

You also need a page for `POST /api/auth/register` with `email`, `password` and `displayName`, a button for `POST /api/auth/logout`, and, if you want them, pages for `POST /api/auth/change-password` and for the routes for users, roles and the audit log. Their addresses are up to you.

**The links in mails** have the token after `#token=`, which browsers do not send to servers:

```ts
const token = new URLSearchParams(location.hash.slice(1)).get('token');
// Otherwise it stays in the history and in copied addresses.
history.replaceState(history.state, '', location.pathname + location.search);
```

If your router keeps the address itself, remove the token through the router.

**Wait for a click before you verify.** Some mail scanners open every link. They would verify an address whose owner has not agreed to it.

**Do not say whether an account exists.** Registration, "Forgot your password?" and a new verification mail always get the same answer. Show the same text too, for example "We sent a mail to this address. Follow it to finish." There is a mail in both cases. The login answers 401 for an unknown address, a wrong password and an address that is not verified yet. The API sends a new link in the last case, so add a hint for everyone: "If you have not verified your email address yet, use the link in the latest mail from us."

**Returning to a page after the login:** if you keep its address in a parameter such as `?returnUrl=`, accept only paths in your own app. Otherwise a link to your login page can lead to another site:

```ts
function safeReturnUrl(url: string | null): string {
  if (!url?.startsWith('/')) return '/';
  try {
    const { origin, pathname, search, hash } = new URL(url, location.origin);
    const inside = origin === location.origin && !pathname.startsWith('//');
    return inside ? pathname + search + hash : '/';
  } catch {
    return '/';
  }
}
```

## 5. Add the social login

`GET /api/auth/providers` answers with the providers that have keys, as `{ "providers": ["<name>"] }`. Show a link for each:

```html
<a href="/api/auth/<name>">Continue with …</a>
```

It has to be a normal link that leaves the page, not a request from a script and not a link of your router. The provider sends the browser back to the API, which sets the cookies and redirects to `/`, or to `/login?error=` with one of these codes: `oauth_cancelled`, `oauth_email_not_verified` or `oauth_failed`. Choose your text by the code, and never show the parameter itself. Anyone can write something into a link.

The callback URL at the provider starts with `WEB_ORIGIN`, for example `http://localhost:4200/api/auth/<name>/callback`. Change it there too when you change `WEB_ORIGIN`.

## 6. Put it on a server

Build the frontend, and let one server deliver its files and pass `/api` on to the API. With Caddy, which also gets the certificate:

```
app.example.com {
  handle /api/* {
    reverse_proxy 127.0.0.1:3000
  }
  handle {
    root * /srv/frontend
    try_files {path} /index.html
    file_server
    header Content-Security-Policy "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"
    header Referrer-Policy no-referrer
    header X-Content-Type-Options nosniff
  }
}
```

- **`try_files`** answers an unknown path such as `/verify-email` with your `index.html`. Without it, the links in mails end in a 404.
- **The policy** limits what a script can do that gets into the page. It cannot read the session, but it can act as the user while the page is open. Some frameworks and UI kits need `'unsafe-inline'` for styles. Do not add it for scripts.
- **`TRUST_PROXY_HOPS`** is the number of proxies in front of the API, here `1`. With a wrong number, the rate limits do not work. [Deployment](deployment.md#3-check-the-client-addresses) says how to check it, and what else the API needs.

## 7. Check it

1. Create an account, open the link in the mail, click, and log in. With Mailpit, all mails are at http://localhost:8025.
2. Reload the page. You are still logged in.
3. Delete the cookie `access_token` in the developer tools of the browser and use the app. It goes on without a login, and the network tab shows one `POST /api/auth/refresh`, also when the page sends several requests at once.
4. Do the same with two tabs open. Both stay logged in.
5. Use "Forgot your password?", set a new password, and log in with it.
6. Log out, then use the "back" button. No page shows data of the user.
7. Open `/verify-email` directly in production. It shows your page and not a 404.
