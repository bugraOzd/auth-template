import { removeLockedImporter, removeRootDependency } from './lockfile.ts';
import type { Project } from './project.ts';

/**
 * Leaves the API, for people who bring their own frontend. Removes both web apps with their theme
 * and browser tests. Where the documents say "web app", they now mean the one of the user.
 */
export function removeWebApps(project: Project): void {
  removePackages(project);
  removeContainers(project);
  removeJobs(project);
  editReadme(project);
  editInstructions(project);
  editGuides(project);
  editDeployment(project);
  editSecurityNotes(project);
}

function removePackages(project: Project): void {
  for (const path of ['apps/web', 'apps/web-react', 'e2e', 'theme']) {
    project.remove(`${path}/`);
    removeLockedImporter(project, path);
  }
  for (const name of ['e2e', 'theme']) project.removeLines('pnpm-workspace.yaml', `- ${name}`, 1);
  // Only packages of Angular use these.
  for (const name of ['lmdb', 'msgpackr-extract']) {
    project.removeLines('pnpm-workspace.yaml', name, 1);
  }
  project.replace(
    'package.json',
    ',\n    "test:browser": "pnpm --filter @auth-template/e2e run test:browser"',
    '',
  );

  removeRootDependency(project, 'angular-eslint');
  removeRootDependency(project, 'eslint-plugin-react-hooks');
  const eslint = 'eslint.config.js';
  project.removeLines(eslint, 'import angular', 1);
  project.removeLines(eslint, 'import reactHooks', 1);
  project.cut(eslint, "  {\n    files: ['apps/web/src/**/*.ts'],", '  prettier,\n');
  project.replace(eslint, "'**/.angular/', ", '');
  project.replace(eslint, 'Nest modules and Angular components', 'Nest modules');
  for (const path of ['.gitignore', '.dockerignore', '.prettierignore']) {
    project.removeLines(path, '.angular', 1);
  }
  project.removeLines('.gitignore', 'test-results/', 1);

  // The mails have no web app to look like.
  project.remove('apps/api/src/mail/mail-theme.spec.ts');
  project.cut(
    'apps/api/src/mail/mail-theme.ts',
    ' *\n * The values repeat the name',
    ' */\nexport const mailTheme',
  );
}

function removeContainers(project: Project): void {
  project.remove('nginx.conf.template');
  project.replace(
    'Dockerfile',
    '# `api` and `web` are for development (compose.yaml). `migrate`, `api-production` and\n# `web-production` are for deployments (compose.production.yaml).',
    '# `api` is for development (compose.yaml). `migrate` and `api-production` are for deployments\n# (compose.production.yaml).',
  );
  project.cut('Dockerfile', 'FROM base AS web\n', '# Runs once per deployment.');
  project.cutToEnd('Dockerfile', '\nFROM web AS web-build');

  project.cut('compose.yaml', '  web:\n', 'volumes:\n');

  const production = 'compose.production.yaml';
  project.cutToEnd(production, '\n  web:\n');
  project.replace(
    production,
    '# proxy that ends TLS in front of `web`.',
    '# proxy that ends TLS in front of `api`.',
  );
  project.replace(
    production,
    '# The TLS proxy and the nginx in `web` each add one address to X-Forwarded-For.',
    '# The TLS proxy adds one address to X-Forwarded-For.',
  );
  project.replace(production, '${TRUST_PROXY_HOPS:-2}', '${TRUST_PROXY_HOPS:-1}');
  project.replace(
    production,
    '    environment: *api-environment\n',
    '    environment: *api-environment\n    ports:\n      - 127.0.0.1:${API_PORT:-3000}:3000\n',
  );
}

function removeJobs(project: Project): void {
  const ci = '.github/workflows/ci.yml';
  project.cut(ci, '  browser:\n', '  compose:\n');

  project.replace(ci, ' --set web.tags=auth-template-web', '');
  project.removeLines(ci, 'http://localhost:4200/api/health', 1);
  project.replace(ci, 'log in through the web proxy,', 'log in,');
  project.replace(ci, 'http://localhost:4200/api/auth/', 'http://localhost:3000/api/auth/');

  project.removeLines(ci, '--set web.tags=auth-template-production-web', 1);
  project.replace(ci, 'Check the pages, their headers, the API and', 'Check the API and');
  project.replace(ci, 'web=http://localhost:8080', 'api=http://localhost:3000');
  project.removeLines(ci, 'headers.txt', 2);
  project.replaceAll(ci, '"$web/', '"$api/');
}

function editReadme(project: Project): void {
  const readme = 'README.md';
  const edits: [from: string, to: string][] = [
    [
      'Use "Forgot your password?" on the login page with that address to set one.',
      'Use `POST /api/auth/forgot-password` with that address to set one.',
    ],
    ['The login page shows a text for each.', 'Your login page has to show a text for each.'],
    [
      'The pages remove it from the address bar. The verification page waits for a click, because some mail scanners open every link.',
      'What your pages have to do with it is in [Connect a frontend](docs/connect-a-frontend.md#4-build-the-pages).',
    ],
    [
      'All mails share one design with the name, colors and logo of the web app.',
      'All mails share one design.',
    ],
    ['Each e2e and browser run creates', 'Each e2e run creates'],
  ];
  for (const [from, to] of edits) project.replace(readme, from, to);
  project.cut(readme, 'pnpm build       # test:browser runs', 'pnpm audit ');
  project.cut(readme, 'The browser tests use the ports', 'Each e2e run creates');
}

function editInstructions(project: Project): void {
  const path = 'AGENTS.md';
  project.removeLines(path, '- `e2e`: ', 1);
  project.removeLines(path, '- `theme`: ', 1);
  project.replace(
    path,
    'already built. Extend these parts',
    'already built. It has no web app. Extend these parts',
  );
  project.replace(path, 'the API, the web app and the tests.', 'the API and the tests.');
  project.replace(path, 'table, protected routes, page  |', 'table, protected routes, tests |');
  project.removeLines(path, 'docs/theming.md', 1);
  project.removeLines(path, 'pnpm test:browser', 1);
  project.replace(
    path,
    'and the API client of the web app does the rest.',
    'and [the guide](docs/connect-a-frontend.md) has a client that does the rest.',
  );
  alignTables(project, path);
}

function editGuides(project: Project): void {
  const feature = 'docs/add-feature.md';
  project.replace(
    feature,
    'a table, three routes, tests and a page.',
    'a table, three routes and tests.',
  );
  project.replace(
    feature,
    'where lint, type checks, unit, API and browser tests and the build passed.',
    'where lint, type checks, unit and API tests and the build passed.',
  );
  project.cutToEnd(feature, '\n## 4. Add the page');

  const permission = 'docs/add-permission.md';
  project.cut(permission, 'The web app has a type with the same names', '## 2. Protect the route');
  project.cut(permission, '## 5. Use it in the web app', '## Removing or renaming one');

  project.cut(
    'docs/add-oauth-provider.md',
    'For the label of the button, add the name to `LABELS`',
    '## 4. Test it',
  );

  const mails = 'docs/mails.md';
  project.cut(mails, 'The name and the colors are the same as in the', '**Logo:**');
  project.replace(
    mails,
    ' After a change of `logo.svg` in the web app, export this file again. No test compares the two.',
    '',
  );
  project.replace(
    mails,
    'follows the device, not the choice in the web app.',
    'follows the device.',
  );
  project.replace(
    mails,
    'use "Forgot your password?" in the web app.',
    'send `POST /api/auth/forgot-password` with the address of an account, for example at http://localhost:3000/api/docs.',
  );
  project.remove('docs/theming.md');
}

function editDeployment(project: Project): void {
  const path = 'docs/deployment.md';
  const edits: [from: string, to: string][] = [
    [
      'The repository has production images and an example for one server. CI builds the images, starts them and runs the browser tests against the web image. The author has not run them on a public server.',
      'The repository has production images of the API and an example for one server. CI builds and starts them. The author of the template has not run them on a public server. [Connect a frontend](connect-a-frontend.md#6-put-it-on-a-server) has the part about your frontend.',
    ],
    [
      `browser ── https ──> your TLS proxy ── http ──> web (nginx) ── /api ──> api ──> PostgreSQL
                                                                         └────> mail server`,
      `browser ── https ──> your TLS proxy ── /api ──> api ──> PostgreSQL
                           │                     └────> mail server
                           └──> files of your frontend`,
    ],
    ['the images `api` and `web` are', 'the image `api` are'],
    [
      ' The web app gets new ones by itself.',
      ' The next refresh of each session creates a new one.',
    ],
    [
      `The web app now listens on \`127.0.0.1:8080\` (\`WEB_PORT\` in the shell changes the port). Point your TLS proxy there. With Caddy, this is the whole configuration:

\`\`\`
app.example.com {
  reverse_proxy 127.0.0.1:8080
}
\`\`\`

Then open the site, choose "Forgot your password?" and enter`,
      `The API now listens on \`127.0.0.1:3000\` (\`API_PORT\` in the shell changes the port). Let your TLS proxy pass \`/api\` on to it, and deliver your frontend at all other addresses. [Connect a frontend](connect-a-frontend.md#6-put-it-on-a-server) has an example for Caddy.

Then open the site, go to your page for a forgotten password and enter`,
    ],
    ['| TLS proxy, then `web`, then API ', '| TLS proxy, then API '],
    ['| `2`, set in', '| `1`, set in'],
    ['| CDN, then TLS proxy, then `web`, then API ', '| CDN, then TLS proxy, then API '],
    ['| `3` ', '| `2` '],
    [
      'The API and `web` must not be reachable around the proxies, because the header could then be invented again. `compose.production.yaml` publishes only `web`, and only on `127.0.0.1`.',
      'The API must not be reachable around the proxies, because the header could then be invented again. `compose.production.yaml` publishes it only on `127.0.0.1`.',
    ],
    [
      ' nginx logs addresses without their query, because the callback of a login contains a code. Check that your TLS proxy does the same.',
      ' Let your proxy log addresses without their query, because the callback of a login contains a code.',
    ],
    ['change it in `nginx.conf.template` and `apps/api/', 'change it in `apps/api/'],
  ];
  for (const [from, to] of edits) project.replace(path, from, to);
  project.removeLines(path, '| `web-production` ', 1);
  alignTables(project, path);
}

function editSecurityNotes(project: Project): void {
  const path = 'docs/SECURITY.md';
  const guide = '[Connect a frontend](connect-a-frontend.md)';
  project.replace(
    path,
    'What the API and the web app protect against',
    'What the API protects against',
  );
  project.replace(
    path,
    ' `web:` stands for a unit test of the web app, and `browser:` for a file in `e2e/tests`.',
    '',
  );
  project.cut(path, '### The web app\n', '## Defense against password guessing');
  project.replace(
    path,
    '## Defense against password guessing',
    `### Your frontend

It is not part of this project, so nothing here covers it. ${guide} says what it has to do.

## Defense against password guessing`,
  );
  project.cut(path, 'The production image of the web app sends', '## Vulnerable dependencies');
  project.replace(
    path,
    '## Vulnerable dependencies',
    `Your frontend needs headers of its own. ${guide} has an example.

## Vulnerable dependencies`,
  );
  project.replace(
    path,
    'API (`protection`) and production image of the web app',
    'API (`protection`)',
  );
  project.replace(
    path,
    'Cookies are cleared, only the choice of light or dark mode is stored, and all tabs forget the user (`browser: session`). If the server cannot be reached, the logout fails and says so',
    'Cookies are cleared. The rest is up to your frontend',
  );
  replaceRow(project, path, '| 7.4.4 Visible logout ', '| Not covered | Up to your frontend |');
  alignTables(project, path);
}

/** Replaces the cells after the first one. */
function replaceRow(project: Project, path: string, start: string, rest: string): void {
  const row = project
    .read(path)
    .split('\n')
    .find((line) => line.startsWith(start));
  if (!row) throw new Error(`${path} has no row ${start}`);
  project.replace(path, row, `${start}${rest}`);
}

/** Pads the cells of all tables like Prettier, which projects check their files with. */
function alignTables(project: Project, path: string): void {
  const aligned = project.read(path).replace(/^\|.*\|(?:\n\|.*\|)+$/gm, (table) => {
    const rows = table.split('\n').map((row) =>
      row
        .slice(1, -1)
        .split(/(?<!\\)\|/)
        .map((cell) => cell.trim()),
    );
    const isRule = (row: string[]) => row.every((cell) => /^-+$/.test(cell));
    const widths = (rows[0] ?? []).map((_, column) =>
      Math.max(3, ...rows.filter((row) => !isRule(row)).map((row) => row[column]?.length ?? 0)),
    );
    return rows
      .map((row) => {
        const cells = widths.map((width, column) =>
          isRule(row) ? '-'.repeat(width) : (row[column] ?? '').padEnd(width),
        );
        return `| ${cells.join(' | ')} |`;
      })
      .join('\n');
  });
  project.write(path, aligned);
}
