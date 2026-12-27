# Publishing

`create-auth-starter` is published by hand from a computer. Version 0.1.0 was the first, on 27 December 2026. For a new version, start with [step 3](#3-publish).

The repository should be public first, for two reasons:

- The README on npm links to the repository. While that is private, everyone else gets "404 Not Found" for these links, and for those in the created projects.
- Nobody could use the form for reporting vulnerabilities.

Creating a project works either way, because the package contains the template. For the same reason, everyone can read the code of the template as soon as the package is published.

## 1. Make the repository public

1. Look for secrets in all branches and pull requests, for example with [Gitleaks](https://github.com/gitleaks/gitleaks). The names and email addresses in commits, the texts of pull requests and the logs of GitHub Actions become public, too.
2. Delete branches that are merged or no longer needed.
3. In the settings under "Actions", "General", check that "Workflow permissions" is read-only and that workflows of pull requests from forks need approval. GitHub shows the approval setting for public repositories only, so check it again after the change.
4. Change the visibility in the settings of the repository, under "General", "Danger Zone".
5. Right after that, turn on "Private vulnerability reporting" under "Advanced Security". `docs/SECURITY.md` and the issue forms link to it, and GitHub offers it only for public repositories.
6. Open the README, the comparison and "New issue" in a private window, and check the pictures and links.

## 2. Prepare the npm account

Only needed once.

1. Create an account on [npmjs.com](https://www.npmjs.com/signup) and confirm its email address. **The address becomes public with the first package**, so use one that may be.
2. Turn on [two-factor authentication](https://docs.npmjs.com/configuring-two-factor-authentication/). npm no longer accepts new authenticator apps, so use a passkey (Touch ID, Windows Hello) or a security key. Keep the recovery codes somewhere else.

## 3. Publish

1. Set the version in `package.json` and commit it. A version can never be used twice, not even after it was removed.
2. Start from the current `main`, without local changes and with passing checks on GitHub. The package contains the files that Git tracks, as they are on disk, so `git status --short` must print nothing.

   ```bash
   git switch main
   git pull
   git status --short
   npx pnpm@12.30.1 install --frozen-lockfile
   ```

3. Test all 16 kinds of projects, because pull requests test only 4 of them. The merge of a change that affects them starts this by itself, so look there first. On GitHub, open "Actions", "CLI", "Run workflow" and choose `main` and `all`. Continue when it has passed. From the command line, `gh workflow run cli.yml --ref main --field projects=all` does the same.
4. Log in and look at what would be published. `npm publish` builds the package first, also with `--dry-run` (`prepack`).

   ```bash
   cd packages/cli
   npm login
   npm publish --dry-run
   ```

5. Publish. npm asks for the second factor in the browser.

   ```bash
   npm publish
   ```

6. Wait until `npm view create-auth-starter version` shows the new version. The first publish took about three minutes, and npm showed the placeholder `0.0.0-stage` until then. For a short time after that, the download still failed with a 404. Then try it in an empty directory outside the repository:

   ```bash
   npx create-auth-starter@latest my-app
   cd my-app
   docker compose up --wait
   ```

## If something is wrong

Publish a fixed version with a higher number, and mark the broken one: `npm deprecate create-auth-starter@0.1.0 "Use 0.1.1"`. Removing a version is [possible within 72 hours](https://docs.npmjs.com/policies/unpublish/) if no other package depends on it, and later only under more conditions. Copies that others made stay.

## Later: publish from GitHub Actions

With [trusted publishing](https://docs.npmjs.com/trusted-publishers/), a workflow can publish without a stored token. It is set up in the settings of the package on npm, so the first version is published by hand. From a public repository, npm then also shows which commit and workflow a version comes from (provenance). There is no such workflow yet.
