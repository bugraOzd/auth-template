# Add the login to an existing React app

This adds the API and the pages for accounts to a React app that you already have. Your own pages can stay open to everyone.

It was tried with one small app: React 19.3, React Router 8.5 and Vite 8.4, with global styles of its own. Registration, verification, login and logout worked in Chromium, on the dev server and with the policy [below](#content-security-policy), and the look of the app's own page did not change. Other versions and other bundlers have not been tried.

## Check that it fits

- **React Router, in the browser.** The pages use `react-router`, and read `document.title` when they load. Server-side rendering, as in Next.js, does not work.
- **Your app is at the root of its address.** The mails link to `/verify-email` and `/reset-password`. An app under a path such as `/shop/` has not been tried.
- **The paths are free:** `/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`, `/profile`, and `/admin/…` with the admin pages.
- **Data that needs a login comes from the new API.** If you already have a backend, it does not know these sessions. Move such routes into the API, with [this guide](add-feature.md).

## 1. Get the API

[Create a project](../README.md#create-a-project) with `--web react` next to your app. Keep it: it has the API, its database and its tests. In its `.env`, set `WEB_ORIGIN` to the address of your app in development, for example `http://localhost:5173`. The links in mails and the social login use it. Then start the API without the web app of the project:

```bash
docker compose up --wait api
```

## 2. Copy the pages

Copy the folder `apps/web/src/auth` of the new project into `src` of your app, and install React Router if you do not have it:

```bash
npm install react-router
```

The folder imports nothing else. Its tests, `*.spec.ts`, `*.spec.tsx` and `testing.tsx`, need Vitest with `globals` and jsdom, and `@testing-library/react`. Delete them if you do not want to set these up.

## 3. Add the routes

Start the session before the app is drawn, and draw the app inside a router:

```tsx
import { startSession } from './auth';

startSession();
createRoot(root).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
```

Then add `authRoutes` to your routes:

```tsx
import { Link, useRoutes } from 'react-router';
import { authRoutes, RequireLogin, session, useSession } from './auth';

const routes = [
  { path: '/', element: <Home /> },
  {
    path: '/saved',
    element: (
      <RequireLogin>
        <Saved />
      </RequireLogin>
    ),
  },
  ...authRoutes,
];

export function App() {
  const { user } = useSession();
  return (
    <>
      <nav>
        {user ? (
          <button onClick={() => void session.logout()}>Log out</button>
        ) : (
          <Link to="/login">Log in</Link>
        )}
      </nav>
      {useRoutes(routes)}
    </>
  );
}
```

**The login is optional.** Only pages inside `<RequireLogin>` ask for one. All others, such as `/` here, work for guests. `user` is `undefined` until the API has answered, `null` for a guest, and has the name and email address after a login.

If the API cannot be reached, open pages still work. `logout()` rejects when the API does not answer, so show an error there.

Send requests to the API with `api.get()` and `api.post()` or with `useApi()`, all from `./auth`. They add the CSRF header and refresh the session.

## 4. Set the colors

The styles of the pages apply only inside the element with the class `auth`, and read their colors and fonts from variables. Copy the first rule of `theme/theme.css` into your styles, and change `:root` to `.auth`, so that the variables do not reach your own pages either:

```css
.auth {
  color-scheme: light;
  --text: light-dark(#1c2024, #edeef0);
  --background: light-dark(#ffffff, #14171a);
  /* and the others */
}
```

`color-scheme` has to fit your app. With `light dark`, the pages follow the system, which looks wrong in an app that is always light.

It does not work the other way around: your global rules, such as a color for every `h1`, also apply inside the pages where `auth.css` does not set the same property.

## 5. Use one address for both

The browser has to see the app and the API at the same address, because the session is in cookies with `SameSite=Lax`, and the API allows no other origin. So `/api` is forwarded to the API.

In development, with Vite:

```ts
server: {
  proxy: { '/api': 'http://localhost:3000' },
},
```

In production, the server in front of your app does it. `nginx.conf.template` of the project is an example. [Deployment](deployment.md) lists what else the API needs, such as TLS and `TRUST_PROXY_HOPS`.

The server must also answer an unknown path such as `/verify-email` with your `index.html`, or the links in mails end in a 404.

## Content-Security-Policy

If your app sends a policy, the pages need no more than this:

```
script-src 'self'; style-src 'self'; connect-src 'self'; form-action 'self'
```

If it sends none, consider adding one. It limits what a script can do that gets into the page. `nginx.conf.template` has the whole policy of the template.

## Check it

1. Open your app as a guest. It should look and work as before.
2. Create an account, open the link in the mail at http://localhost:8025, and log in.
3. Open a page inside `<RequireLogin>` as a guest. After the login, you should be back on it.
4. Open `/verify-email` directly in production. It should show the page and not a 404.
