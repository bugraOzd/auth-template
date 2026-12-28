# create-auth-starter

Creates a project with a NestJS API and an Angular or React app that have registration, login, email verification, password reset, social login, sessions in httpOnly cookies, roles and an audit log. Or only the API, for your own frontend. It is made from [AuthTemplate](https://github.com/bugraOzd/auth-template), which documents the design and its limits.

```bash
npx create-auth-starter my-app
```

Needs Node.js 22.22.3, 24.15 or 26 (or a later version of these lines), and Docker with Compose to run the project.

Login with real Google and GitHub keys and a deployment on a public server have not been tried yet. The tests use a stand-in for the providers.

## Options

Without flags, it asks for the name of the app and what to include. Choose the framework with the arrow keys and Enter, and answer yes or no with `y` or `n`, which needs no Enter. Enter alone takes the answer that is shown. Ctrl+C, Ctrl+D or Escape at a question ends it, and nothing is created.

```text
◇  App name
│  my-app
│
◆  Frontend framework
│  ● Angular
│  ○ React
│  ○ No web app
│  ↑/↓ to navigate • Enter: confirm
└
```

It does not ask for what a flag already answers. `--yes` asks nothing and uses the defaults for the rest. That is also the way to run it without a terminal, for example in CI.

| Flag | Default | |
|---|---|---|
| `--web angular`, `react` or `none` | `angular` | The web app. With `none`, you get only the API, for your own frontend |
| `--providers google,github` | both | Login providers, or `none` |
| `--mail mailpit` or `smtp` | `mailpit` | Mailpit shows the mails on your machine and sends none |
| `--smtp-host`, `--smtp-port` | port 587 | The mail server, for `--mail smtp` |
| `--mail-from` | `no-reply@example.com` | Sender of the mails |
| `--admin-ui`, `--no-admin-ui` | included | Pages for users, roles and the audit log. Not with `--web none` |
| `--admin-email` | empty | Account that becomes the first admin |
| `--no-install` | | Does not install the packages |

## With an AI assistant

`--yes` asks no questions, so an assistant can run the tool with the flags above. The project has an `AGENTS.md` with its commands, guides and security rules, and a `CLAUDE.md` that imports it for Claude Code. [The setup guide for assistants](https://github.com/bugraOzd/auth-template/blob/main/docs/ai-setup.md) covers the steps before that.

## What is left out

- **The other web app:** its code, tests and packages. The chosen one is always in `apps/web`.
- **Both web apps, with `--web none`:** also their theme and browser tests. The project gets a [guide for connecting a frontend](https://github.com/bugraOzd/auth-template/blob/main/docs/connect-a-frontend.md) in any framework that runs in the browser. There are no ready-made pages for others than Angular and React.
- **A login provider:** its code, tests, settings and packages. The code that all providers share stays, also with `none`, so that you can add one later. Without a provider, its routes answer 404.
- **The admin pages:** the pages and their tests. The API keeps its routes for users, roles and the audit log.
- **Mailpit, with `--mail smtp`:** the container of the local environment. The tests of the project still use one.

## License

MIT. The project gets the license text as `LICENSE-TEMPLATE`, which has to stay there. The license of your own code is up to you.

## Secrets

The tool writes `.env` with a random JWT secret and database password. Git ignores the file. It never asks for client secrets or the password of a mail server, because flags end up in the history of your shell. Put those into `.env` yourself.

It only writes to a new or empty directory. It uses the network only to install packages.
