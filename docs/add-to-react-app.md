# Add the login to an existing React app

This adds the API and the pages for accounts to a React app that you already have. Your own pages can stay open to everyone.

It was tried with one small app: React 19.3, React Router 8.5 and Vite 8.4, with global styles of its own. Registration, verification, login and logout worked in Chromium, on the dev server and with the policy [below](#content-security-policy), and the look of the app's own page did not change. Other versions and other bundlers have not been tried.

The parts about [an app that stays open](#4-keep-the-app-open-behind-the-login), [a build without accounts](#a-build-without-accounts) and [the API in your repository](#move-the-api-into-your-repository) come from a second app, which has an editor with unsaved work, a UI kit and npm workspaces.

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

The API can also [move into your repository](#move-the-api-into-your-repository), but that is easier once everything works.

## 2. Copy the pages

Copy the folder `apps/web/src/auth` of the new project into `src` of your app, and install React Router if you do not have it:

```bash
npm install react-router
```

The folder imports nothing else.

**Keep its formatting.** Copy `.prettierrc` of the project into `src/auth` too, and format the folder only with that. If your own style changes every line, a later fix from the template no longer applies as a patch. Also write down the commit of the template that you copied, so that you can compare it with a newer one. If your ESLint rules are about formatting, turn them off for this folder.

**Its tests** are `*.spec.ts`, `*.spec.tsx` and `testing.tsx`. They need Vitest with jsdom, `@testing-library/react` and `@testing-library/dom`. Your test setup may differ in two ways:

- **No global test functions.** The files use `describe`, `it`, `expect` and `vi` without an import. Set `globals: true` in the `test` part of your Vite config and add `vitest/globals` to `types` in `tsconfig.json`, or import what each file uses from `vitest`.
- **No types of Node.js.** `independence.spec.ts` imports `node:path`. Install `@types/node` and add `node` to `types`, or delete this file. It only checks that the folder imports nothing from outside.

Delete all of them if you do not want to set this up.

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

## 4. Keep the app open behind the login

The pages for accounts take the place of your page. Without the steps below, what a guest has not saved is lost when they go to the login.

**Move the state above the routes.** React drops the state of a page that is no longer shown. An app without a router usually keeps everything in its only page. Hold it in a component around the routes instead, for example the provider of your store:

```tsx
<BrowserRouter>
  <Workspace>
    <App />
  </Workspace>
</BrowserRouter>
```

If the page saves with a delay, save at once when it closes, in the function that its effect returns. Otherwise the last change waits for a timer that is gone.

The social login leaves your app for the site of the provider and loads it again afterwards. Only what is stored in the browser or on a server survives that.

**Set the title again.** The pages for accounts change the title of the tab, and nobody changes it back. Call `usePageTitle('Drafts')` from `./auth` in your own pages, or set only the name of the app:

```tsx
useEffect(() => {
  document.title = APP_NAME;
}, []);
```

`APP_NAME` also comes from `./auth`. It is the title in your `index.html`.

**Add a way back.** The pages for accounts have no link to your app, because in the template every page has a header. If yours does not, put a frame around them:

```tsx
function AccountFrame() {
  return (
    <>
      <header>
        <Link to="/">Back to the app</Link>
      </header>
      <main>
        <Outlet />
      </main>
    </>
  );
}

const routes = [
  { path: '/', element: <Home /> },
  { element: <AccountFrame />, children: authRoutes },
];
```

`Outlet` comes from `react-router`.

**Other tabs.** When someone logs in or out in one tab, the others ask the API who it is now. They do not reload, so open pages keep their work. Pages inside `<RequireLogin>` close until the API has answered, and start empty for the new user. What you keep outside of them stays, so remove what belongs to a user when `user?.id` from `useSession()` changes. One way is `key={user?.id}` on the component that holds it. Do not do that for work that a guest should keep after the login.

## 5. Set the colors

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

## 6. Use one address for both

The browser has to see the app and the API at the same address, because the session is in cookies with `SameSite=Lax`, and the API allows no other origin. So `/api` is forwarded to the API.

In development, with Vite:

```ts
server: {
  proxy: { '/api': 'http://localhost:3000' },
},
```

In production, the server in front of your app does it. `nginx.conf.template` of the project is an example. It also sends `.mjs` files as JavaScript, which nginx does not do by itself. Browsers refuse to run them otherwise, for example the worker of pdf.js. [Deployment](deployment.md) lists what else the API needs, such as TLS and `TRUST_PROXY_HOPS`.

The server must also answer an unknown path such as `/verify-email` with your `index.html`, or the links in mails end in a 404.

## Content-Security-Policy

If your app sends a policy, the pages need no more than this:

```
script-src 'self'; style-src 'self'; connect-src 'self'; form-action 'self'
```

If it sends none, consider adding one. It limits what a script can do that gets into the page. `nginx.conf.template` has the whole policy of the template. React does not need `'unsafe-inline'` for styles, but some UI kits do. Try your app with the policy before you publish it.

**If your app loads data from other sites,** `connect-src 'self'` blocks it. Add the addresses that you need:

```
connect-src 'self' https://data.example.com
```

If your users choose the address, only `connect-src 'self' https:` works, which allows every site. The price: a script that gets into the page could then send what it finds to anyone. It cannot read the session, which is in httpOnly cookies, but it can act as the user while the page is open. `script-src 'self'` is what keeps such a script out, so do not loosen that as well.

## A build without accounts

A demo on a static host has no API. With a normal import of `./auth`, that build still contains the pages and asks for the user at the start. Import everything about accounts in one file, and load it only if a variable is set:

```tsx
// src/with-accounts.tsx
import { BrowserRouter } from 'react-router';
import { App } from './app';
import { startSession } from './auth';

export function start() {
  startSession();
  return (
    <BrowserRouter>
      <App />
    </BrowserRouter>
  );
}
```

```tsx
// src/main.tsx
let app = <AppWithoutAccounts />;
if (import.meta.env.VITE_ACCOUNTS === 'true') {
  const { start } = await import('./with-accounts');
  app = start();
}
createRoot(root).render(app);
```

Vite replaces the condition while it builds. If it is false, the import is removed, and with it the pages and the requests to the API. This works only if no other file of that build imports `./auth`, so give your own components what they need as props, such as the menu with "Log in".

## Move the API into your repository

The API does not have to stay in its own project. Copy `apps/api`, `.env.example`, `compose.yaml`, `compose.production.yaml`, `Dockerfile`, `.dockerignore`, `nginx.conf.template`, and `e2e` if you want the browser tests. Also copy `LICENSE-TEMPLATE`, because the license asks for it. Add what `.gitignore` of the project has, above all `.env`.

This is what had to change with the API in `api`, as an npm workspace. The template uses pnpm and has the API one folder deeper:

| Where                                                      | What                                                                                                                                         |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `package.json` of the API                                  | The path to `.env` in `dev:local` and `db:seed`                                                                                              |
| `prisma.config.ts`                                         | The path to `.env`                                                                                                                           |
| `src/config/config.spec.ts`                                | The path to `.env.example`                                                                                                                   |
| `src/config/config.ts`                                     | The default for `WEB_ORIGIN` in development, which is `http://localhost:4200`. The test of it too                                            |
| `test/support/database.ts`, `e2e/start-api.mjs`            | The path to the command `prisma`. npm installs it in `node_modules` of the root                                                              |
| `src/mail/mail-theme.spec.ts`                              | It compares the mails with `index.html` and `theme/theme.css`. Let it read your files, or delete it                                          |
| `Dockerfile`, `compose.yaml`                               | The paths, `npm ci` instead of `pnpm install`, and the port and folders of your app                                                          |
| `nginx.conf.template`                                      | The folder with a hash in its names: `hashed` here, `assets` in Vite by default                                                              |
| `overrides` in `pnpm-workspace.yaml`                       | Move them to `overrides` in your root `package.json`. They replace versions with known vulnerabilities, and npm does not read the other file |
| ESLint, TypeScript, Prettier and Vitest of your repository | Leave out the folder, or give it the settings of the project                                                                                 |

Then run the tests of the API in the new place, `test` and `test:e2e`. The second one needs the containers `postgres-test` and `mailpit-test`.

## Check it

1. Open your app as a guest. It should look and work as before.
2. Create an account, open the link in the mail at http://localhost:8025, and log in.
3. Change something in your app without saving it, go to the login and back. The change and the title of the tab should be as before.
4. Log out in a second tab. The first one should follow without losing what you typed on an open page.
5. Open a page inside `<RequireLogin>` as a guest. After the login, you should be back on it.
6. Open `/verify-email` directly in production. It should show the page and not a 404.
