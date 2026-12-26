import { removeLockedDependency } from './lockfile.ts';
import { type Provider, PROVIDERS, type SmtpServer, type WebApp } from './options.ts';
import type { Project } from './project.ts';

interface ProviderDetails {
  label: string;
  /** Prefix of its variables. */
  env: string;
  packages: string[];
}

const DETAILS: Record<Provider, ProviderDetails> = {
  google: {
    label: 'Google',
    env: 'GOOGLE_CLIENT_',
    packages: ['passport-google-oauth20', '@types/passport-google-oauth20'],
  },
  github: {
    label: 'GitHub',
    env: 'GITHUB_CLIENT_',
    packages: ['passport-github2', '@types/passport-github2'],
  },
};

const SOCIAL_LOGIN_COMMENT = '# Social login. Leave a provider empty to keep it disabled.';

/**
 * Removes the login providers that were not chosen. What all providers share stays, also when none
 * is left: without a provider its routes answer 404, and docs/add-oauth-provider.md builds on it.
 */
export function keepProviders(project: Project, chosen: readonly Provider[], web: WebApp): void {
  const removed = PROVIDERS.filter((provider) => !chosen.includes(provider));
  if (removed.length === 0) return;

  for (const provider of removed) {
    const { label, env, packages } = DETAILS[provider];
    project.remove(`apps/api/src/auth/oauth/${provider}.provider.ts`);
    project.remove(`apps/api/test/support/${provider}.stand-in.ts`);
    project.removeLines('apps/api/src/auth/oauth/oauth-providers.ts', `/${provider}.provider`, 1);
    project.removeLines('apps/api/test/support/real-providers.ts', `/${provider}.stand-in`, 1);
    project.removeLines('apps/api/src/config/config.ts', env, 4);
    project.removeLines('.env.example', env, 2);
    project.removeLines('e2e/start-api.mjs', env, 2);
    project.removeLines('e2e/tests/session.spec.ts', `Continue with ${label}`, 1);
    project.removeLines('README.md', `\`${env}ID\``, 1);
    project.removeLines('README.md', `- **${label}:**`, 1);
    for (const name of packages) {
      project.removeLines('apps/api/package.json', `"${name}"`, 1);
      removeLockedDependency(project, 'apps/api', name);
    }
  }

  const list = (names: string[]) => names.join(', ');
  const all = (item: (provider: Provider) => string) => list(PROVIDERS.map(item));
  const kept = (item: (provider: Provider) => string) => list(chosen.map(item));
  project.replace(
    'apps/api/src/auth/oauth/oauth-providers.ts',
    `[${all((name) => name)}]`,
    `[${kept((name) => name)}]`,
  );
  project.replace(
    'apps/api/test/support/real-providers.ts',
    `[${all((name) => `${name}StandIn`)}]`,
    `[${kept((name) => `${name}StandIn`)}]`,
  );
  const label = (name: Provider) => `${name}: '${DETAILS[name].label}'`;
  project.replace(
    web === 'react' ? 'apps/web/src/auth/pages/providers.ts' : 'apps/web/src/app/auth/providers.ts',
    `{ ${all(label)} }`,
    chosen.length > 0 ? `{ ${kept(label)} }` : '{}',
  );

  if (chosen.length === 0) {
    project.removeLines('e2e/start-api.mjs', '// Shows the buttons.', 1);
    project.replace('.env.example', `${SOCIAL_LOGIN_COMMENT}\n\n`, '');
    project.replace(
      'README.md',
      'Create an OAuth client, and set its ID and secret in `.env`:\n\n\nFor local development, `<WEB_ORIGIN>` is `http://localhost:4200`.',
      'No provider is built in, so the routes for them answer 404. The [guide](docs/add-oauth-provider.md) adds one.',
    );
  }
}

/** Removes the pages for users, roles and the audit log. The API keeps their routes. */
export function removeAdminUi(project: Project, web: WebApp): void {
  project.remove('e2e/tests/admin.spec.ts');
  if (web === 'react') removeReactAdminUi(project);
  else removeAngularAdminUi(project);

  project.replace(
    'docs/add-permission.md',
    'use the page "Roles" in the web app or `PUT /api/roles/:id/permissions`',
    'use `PUT /api/roles/:id/permissions`',
  );
}

function removeAngularAdminUi(project: Project): void {
  const app = 'apps/web/src/app';
  project.remove(`${app}/admin/`);
  // Only those pages use these.
  for (const path of [
    'forms/checkbox-group.ts',
    'ui/dialog.ts',
    'ui/latest-value.ts',
    'ui/load-state.ts',
    'ui/pager.ts',
    'ui/pager.spec.ts',
  ]) {
    project.remove(`${app}/${path}`);
  }

  const routes = `${app}/app.routes.ts`;
  project.cut(routes, "  {\n    path: 'admin/users',", "  { path: 'forbidden',");
  project.replace(routes, 'authGuard, guestGuard, requirePermission }', 'authGuard, guestGuard }');

  const frame = `${app}/app.ts`;
  project.cut(
    frame,
    '            <a\n              *appHasPermission="\'users:read\'"',
    '            <button type="button" class="secondary" (click)="logout()"',
  );
  project.removeLines(frame, 'import { HasPermission }', 1);
  project.replace(frame, 'imports: [HasPermission, ', 'imports: [');

  removeAdminModels(project, `${app}/api/models.ts`);
}

function removeReactAdminUi(project: Project): void {
  const auth = 'apps/web/src/auth';
  project.remove(`${auth}/admin/`);
  // Only those pages use these.
  for (const path of [
    'forms/checkbox-group.tsx',
    'ui/dialog.tsx',
    'ui/format-date.ts',
    'ui/load-state.tsx',
    'ui/page-number.ts',
    'ui/pager.tsx',
    'ui/pager.spec.ts',
  ]) {
    project.remove(`${auth}/${path}`);
  }

  const routes = `${auth}/routes.tsx`;
  project.removeLines(routes, "from './admin/", 3);
  project.cut(routes, "  {\n    path: '/admin/users',", '];\n');
  project.replace(
    routes,
    'GuestOnly, RequireLogin, RequirePermission }',
    'GuestOnly, RequireLogin }',
  );

  const frame = 'apps/web/src/app.tsx';
  project.cut(
    frame,
    '            <HasPermission permission="users:read">',
    '            <button type="button" onClick={() => void logout()}>',
  );
  project.removeLines(frame, '  HasPermission,', 1);

  const guards = `${auth}/session/guards.spec.tsx`;
  project.cut(guards, "describe('admin pages'", "describe('safeReturnUrl'");
  project.removeLines(guards, 'import type { Permission }', 1);

  removeAdminModels(project, `${auth}/api/models.ts`);
}

function removeAdminModels(project: Project, path: string): void {
  project.write(path, `${project.read(path)}<end>`);
  project.cut(path, '\nexport interface UserDetails', '<end>');
  project.replace(path, '<end>', '');
}

/** Lets the API of the local environment use the mail server from .env instead of Mailpit. */
export function useMailServer(project: Project, { host, port }: SmtpServer): void {
  project.replace(
    '.env.example',
    '# Mail. These values match the local Mailpit container (inbox: http://localhost:8025).\nSMTP_HOST=localhost\nSMTP_PORT=1025\n',
    `# Mail server\nSMTP_HOST=${host}\nSMTP_PORT=${String(port)}\n`,
  );

  project.cut('compose.yaml', '  mailpit:\n    image:', '  api:\n');
  project.removeLines('compose.yaml', 'SMTP_HOST: mailpit', 1);
  project.removeLines('compose.yaml', 'SMTP_PORT: 1025', 1);
  project.replace('compose.yaml', '      mailpit:\n        condition: service_started\n', '');

  // The job that starts the local environment reads a mail from Mailpit.
  const ci = '.github/workflows/ci.yml';
  project.replace(
    ci,
    'directly, through the web proxy, and Mailpit',
    'directly and through the web proxy',
  );
  project.removeLines(ci, 'http://localhost:8025/readyz', 1);
  project.cut(ci, '      - name: Register, verify the email', '      - if: failure()');

  project.cut(
    'docs/switch-mail-provider.md',
    'Docker Compose sends all mails',
    '## With an HTTP API',
  );
}
