# Contributing

Thanks for helping. For anything larger than a small fix, open an issue first, so that you do not build something that is out of scope. `SPEC.md` has the scope and the decisions with their reasons.

**Found a security problem?** Do not open an issue. See [Reporting a vulnerability](docs/SECURITY.md#reporting-a-vulnerability).

## Set up

Needs Git, Docker with Compose, and Node.js in a version that `engines` in `package.json` allows. The pnpm version is pinned there too. If your pnpm fails to switch to it, use `npx pnpm@12.30.1` instead of `pnpm`.

```bash
pnpm install
pnpm db:generate
cp .env.example .env
pnpm dev
```

The [README](README.md#quick-start) says what runs where.

## Before you open a pull request

```bash
pnpm lint
pnpm format:check   # pnpm format fixes it
pnpm typecheck
pnpm test
docker compose --profile test up --detach --wait postgres-test mailpit-test
pnpm test:e2e
pnpm build
pnpm --filter ./e2e exec playwright install chromium   # once
pnpm test:browser
WEB_APP=web-react pnpm test:browser
```

CI runs those of them that your changes can affect, for example only the format check for `SPEC.md`. `packages/cli/scripts/changed-checks.ts` has the rules, and a path that it does not know runs everything. A merge to `main` runs nothing again if the pull request has tested the same code.

CI does not test the projects that `create-auth-starter` creates, only the format of their files. After a change in `apps/`, `e2e/`, `theme/` or `packages/cli/`, a maintainer starts the CLI workflow by hand for the branch, once before the merge. It creates a project for each combination of web app, login providers and admin pages, and runs the checks of each one.

- A change in one web app usually belongs into the other one too. Both have to pass the same browser tests.
- Add tests with the change. For a security rule, also test the attack that it prevents.
- `create-auth-starter` edits the files of the template by their text. If one of its tests fails after your change in `apps/`, `docs/` or the root files, adjust `packages/cli/src/features.ts` or `web-app.ts`. In the guides, a part under the heading `### Angular` or `### React` only goes into projects with that web app.
- Update the README, `AGENTS.md` and `docs/` if behavior changes. Created projects get `AGENTS.md`, so it must be true there too. Do not claim that something is secure or fast without a test or a measurement in the repository.
- Keep dependencies few, and say in the commit why a new one is needed.
- Write commits like `fix: refuse an expired token`, with `feat:`, `fix:`, `test:`, `docs:` or `ci:`.

## Security rules

A change that breaks one of these is not merged:

- No cryptography of our own.
- No secrets in the repository, and no secrets or full email addresses in logs.
- Refresh, verification and reset tokens are stored only as hashes.
- Answers of the auth routes do not show whether an email address has an account.
- Every route needs a login unless it has `@Public()`. The API checks permissions, not only the web app.
- Every input is validated, and unknown fields are refused.
- Security events are written to the audit log.

If you are unsure about a security decision, ask in the issue or add the question to `docs/OPEN_QUESTIONS.md`.

## Screenshots

If a page in `docs/images` looks different after your change, create the pictures again. This needs `ffmpeg`, the test containers and a build:

```bash
pnpm --filter ./e2e screenshots
```

It uses a new database with made-up people.

## License

By contributing, you agree that your contribution is under the [MIT license](LICENSE).
