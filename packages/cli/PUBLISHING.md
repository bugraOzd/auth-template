# Publishing

Needs an npm account with two-factor authentication. The name was free on 26 December 2026.

1. Set the version in `package.json`. A version cannot be published twice.
2. Commit everything. The package contains the files that Git tracks, as they are on disk.
3. In `packages/cli`, look at what would be published: `npm publish --dry-run`
4. `npm publish`
5. Try it in another directory: `npx create-auth-starter@latest my-app`
6. In the main README, replace the build steps under "Create a project" with that command. Do the same in step 4 of `docs/ai-setup.md`.

`npm publish` builds the package first (`prepack`).

## Before the repository becomes public

1. As soon as it is public, turn on "Private vulnerability reporting" in its settings under "Advanced Security". `docs/SECURITY.md` and the issue forms link to it, and GitHub offers it only for public repositories.
2. Open the README, the comparison and "New issue" in a private window, and check the pictures and links.
