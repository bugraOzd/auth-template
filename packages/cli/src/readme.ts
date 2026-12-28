import type { Options, WebChoice } from './options.ts';

/** Sections of the README of the template that are also true for a project made from it. */
const SECTIONS = ['Configuration', 'API', 'Web app', 'Database changes', 'Tests'];

/** Replaces the README of the template, which is about the template. */
export function createReadme(templateReadme: string, title: string, options: Options): string {
  const sections = SECTIONS.filter(
    (heading) => options.web !== 'none' || heading !== 'Web app',
  ).map((heading) => sectionOf(templateReadme, heading));
  return `${introduction(title, options)}\n${sections.join('\n')}`;
}

function sectionOf(readme: string, heading: string): string {
  const start = readme.indexOf(`\n## ${heading}\n`);
  if (start < 0) throw new Error(`README.md has no section "${heading}"`);
  const end = readme.indexOf('\n## ', start + 1);
  return readme.slice(start + 1, end < 0 ? undefined : end + 1).trimEnd() + '\n';
}

const CONTENTS: Record<WebChoice, string> = {
  angular: 'A NestJS API and an Angular app',
  react: 'A NestJS API and a React app',
  none: 'A NestJS API for your own frontend,',
};

function introduction(title: string, options: Options): string {
  return `# ${title}

${CONTENTS[options.web]} with registration, login, email verification, password reset and roles. Made from [AuthTemplate](https://github.com/bugraOzd/auth-template).

## Start

Needs Docker with Compose. \`.env\` has the settings and secrets of your machine. Git ignores it, so everyone who clones this project creates their own from \`.env.example\`.

\`\`\`bash
docker compose up --wait
\`\`\`

${options.web === 'none' ? firstStepsWithoutWebApp(options) : firstSteps(options)}

**"Port is already allocated":** another program uses the port. For 5432, set \`POSTGRES_PORT=5434\` in \`.env\`, and the same port in \`DATABASE_URL\`.

## Development

\`pnpm dev\` starts the same services with live reload. After \`pnpm install\` and \`pnpm db:generate\` (creates the Prisma client), \`pnpm lint\`, \`pnpm typecheck\` and \`pnpm build\` work outside Docker.

- [Add a feature](docs/add-feature.md)
${
  options.web === 'none'
    ? '- [Connect a frontend](docs/connect-a-frontend.md)'
    : '- [Change the look](docs/theming.md)'
}
- [Add a permission](docs/add-permission.md)
- [Add a login provider](docs/add-oauth-provider.md)
- [Change the mails](docs/mails.md)
- [Switch the mail provider](docs/switch-mail-provider.md)
- [Deployment](docs/deployment.md)
- [Security notes](docs/SECURITY.md)

[AGENTS.md](AGENTS.md) has the instructions for AI coding assistants. Claude Code reads it through \`CLAUDE.md\`. Change it as your project grows.

## License

The parts that come from the template are under the MIT license. Keep [its text](LICENSE-TEMPLATE) in the project. The license of your own code is up to you.
`;
}

function firstSteps({ smtp, adminUi }: Options): string {
  const mails = smtp
    ? 'Follow the link in the mail that you get. If none arrives, check the `SMTP_*` settings in `.env`, and `docker compose logs api`.'
    : 'Open http://localhost:8025, where all mails arrive, and follow the link in the mail.';
  return `1. Open http://localhost:4200 and create an account.
2. ${mails}
3. Log in.

The API describes its routes at http://localhost:3000/api/docs.

**First admin:** set \`SEED_ADMIN_EMAIL\` in \`.env\` and start again. For an address without an account, "Forgot your password?" sets the password. ${
    adminUi
      ? 'Admins see the pages for users, roles and the audit log.'
      : 'There are no pages for admins, but the API has routes for users, roles and the audit log.'
  }`;
}

function firstStepsWithoutWebApp({ smtp }: Options): string {
  const mail = smtp
    ? 'Open the mail that you get. If none arrives, check the `SMTP_*` settings in `.env`, and `docker compose logs api`.'
    : 'Open http://localhost:8025, where all mails arrive.';
  return `There is no web app. [Connect a frontend](docs/connect-a-frontend.md) says how to use yours. To try the API without one:

1. Open http://localhost:3000/api/docs. It describes all routes and can send requests. Create an account with \`POST /api/auth/register\`.
2. ${mail} The link in the mail leads to your frontend, so it does not work yet. Copy what comes after \`#token=\`, and send it as \`token\` with \`POST /api/auth/verify-email\`.
3. Log in with \`POST /api/auth/login\`.

**First admin:** set \`SEED_ADMIN_EMAIL\` in \`.env\` and start again. For an address without an account, \`POST /api/auth/forgot-password\` sends a link. Its token sets the password with \`POST /api/auth/reset-password\`. The API has routes for users, roles and the audit log.`;
}
