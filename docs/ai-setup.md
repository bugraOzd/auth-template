# Create a project with an AI assistant

Instructions for an AI coding assistant whose user wants a project with login, roles and permissions from AuthTemplate. The assistant needs a shell, Git, and Docker on the same machine.

## 1. Check that it fits

It creates a **new** project with a NestJS API, PostgreSQL and, if wanted, an Angular or React app. Tell the user before you start if one of these applies:

- **Adding the login to an existing React app** is manual work, and the API still comes from a new project. Follow [this guide](add-to-react-app.md) instead of step 5 and later.
- **Other existing applications are not supported.** The tool only writes to a new or empty directory, and nothing merges its code into other code. What works is to create a new project and move the application into it. With another stack, use the code and [SECURITY.md](SECURITY.md) only as a reference, and say that you are writing new code that these tests do not cover.
- **Another frontend framework**, such as Vue or Svelte, works with the API, but there are no ready-made pages for it. Use `--web none`, and build them with [this guide](connect-a-frontend.md). It covers frontends that run in the browser, not server-side rendering.
- **Other backend frameworks and databases are not supported.**
- **MFA, passkeys, SAML and multi-tenancy are not included.** [The comparison](comparison.md) names products that have them.

Login with real Google and GitHub keys and a deployment on a public server have not been tried yet.

## 2. Ask the user

Ask once, for everything that the request does not already answer:

| Question                                            | Default                  | Flag                                      |
| --------------------------------------------------- | ------------------------ | ----------------------------------------- |
| Directory? Its last part becomes the project name   | `my-app`                 | first argument                            |
| Web app in Angular or React, or none?               | `angular`                | `--web angular`, `react` or `none`        |
| Login with Google, GitHub, both or none?            | both                     | `--providers google,github`, or `none`    |
| Where do mails go during development?               | `mailpit`, sends nothing | `--mail smtp --smtp-host … --smtp-port …` |
| Sender of the mails?                                | `no-reply@example.com`   | `--mail-from …`                           |
| Pages to manage users and roles, and the audit log? | yes, with a web app      | `--admin-ui` or `--no-admin-ui`           |
| Email address of the first admin?                   | none                     | `--admin-email …`                         |

The name can have at most 40 lowercase letters, digits and hyphens, and starts with a letter. Never ask for passwords or client secrets. There are no flags for them.

## 3. Check the machine

- `node --version` is 22.22.3, 24.15 or 26, or a later version of these lines.
- `docker info` works. If not, ask the user to start Docker.
- The ports 4200, 3000, 5432, 8025 and 1025 are free. Without a web app, 4200 is for your own frontend. If one is taken, find out by what. Do not stop programs of the user.

## 4. Create it

`create-auth-starter` is on npm, so you need no clone of this repository. Do not run `npx create-auth-template` instead: that is a project of someone else. For example:

```bash
npx --yes create-auth-starter my-app --yes --web react --providers google,github --admin-ui
```

The first `--yes` lets npx download the tool without asking. The second one is for the tool and uses the default for everything that has no flag. Without it, the tool asks questions and needs a terminal. It also installs the packages, and writes `.env` with random secrets.

## 5. Start it

In the new project:

```bash
docker compose up --wait
```

The first start builds images and can take several minutes, so allow for that in the timeout. The command returns when everything runs.

If a port is taken:

- **5432:** set `POSTGRES_PORT` in `.env`, for example to `5434`, and the same port in `DATABASE_URL`.
- **3000:** set `PORT` in `.env`.
- **4200, 8025, 1025:** change the first port number in `compose.yaml`. Without a web app, 4200 is not in there. For 4200, also set `WEB_ORIGIN` in `.env` to the new address, because links in mails use it.

If you are not allowed to edit `.env`, ask the user to do it.

## 6. Check it

1. `docker compose ps` shows every service as running, and `api` and `web` as healthy. Without a web app, there is no `web`.
2. If you can use a browser: create an account at http://localhost:4200, open the link in the mail at http://localhost:8025, and log in. Otherwise ask the user to do it. Without a web app, follow "Start" in the README of the new project instead.
3. Optional, takes longer: the checks under "Commands" in `AGENTS.md` of the new project.

## 7. Hand it over

Run `git init` and make a first commit if the user wants one. `.env` must not be in it. Then tell the user:

- The addresses: http://localhost:4200 for the app, http://localhost:8025 for the mails, http://localhost:3000/api/docs for the API.
- **Without a web app:** http://localhost:4200 is the address where the API expects the frontend. The user can change it with `WEB_ORIGIN` in `.env`. `docs/connect-a-frontend.md` in the project says what the frontend has to do.
- **First admin:** choose "Forgot your password?" with the address of `SEED_ADMIN_EMAIL` to set the password. Without a web app, the README of the project has the routes for that. If the variable is empty, set it in `.env` and run `docker compose up --wait` again.
- **Login providers:** a button appears once `.env` has the ID and secret and `docker compose up --wait` has run again. The user creates these at [Google](https://console.cloud.google.com/apis/credentials) with the callback URL `http://localhost:4200/api/auth/google/callback`, or at [GitHub](https://github.com/settings/developers) with `http://localhost:4200/api/auth/github/callback`.
- What you checked and what you did not.

From here on, `AGENTS.md` in the new project has the instructions. Claude Code reads it through `CLAUDE.md`.
