import { readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { parseEnv } from 'node:util';
import { describe, expect, it } from 'vitest';
import { collectTemplate } from '../scripts/template-files.ts';
import { generate } from '../src/generate.ts';
import { type Options, WEB_CHOICES } from '../src/options.ts';
import { type Files, Project } from '../src/project.ts';
import { COMBINATIONS, DEFAULTS } from './combinations.ts';

const template = collectTemplate();
const create = (options: Partial<Options> = {}) => generate(template, { ...DEFAULTS, ...options });
const text = (files: Files, path: string) => new Project(files).read(path);
const envOf = (files: Files) => parseEnv(text(files, '.env'));

/** The files that contain a text. The lockfile only has names of packages. */
const filesWith = (files: Files, pattern: RegExp) =>
  [...files].filter(([, content]) => pattern.test(content.toString('utf8'))).map(([path]) => path);

describe('the template', () => {
  it('has no files that are only about itself, and no secrets', () => {
    const paths = [...template.keys()];
    expect(paths).toContain('.env.example');
    expect(paths).not.toContain('.env');
    expect(paths).not.toContain('CLAUDE.md');
    expect(paths).not.toContain('SPEC.md');
    expect(paths).not.toContain('CONTRIBUTING.md');
    expect(paths).not.toContain('docs/ai-setup.md');
    expect(paths).not.toContain('docs/add-to-react-app.md');
    expect(paths.filter((path) => /ISSUE_TEMPLATE|images|screenshots/.test(path))).toEqual([]);
    expect(paths.filter((path) => path.startsWith('packages/'))).toEqual([]);
    expect(text(template, 'pnpm-lock.yaml')).not.toContain('packages/cli');
  });
});

// npm only adds a license to a package from the folder of that package.
it('has the same license in the package of the tool', () => {
  const own = readFileSync(new URL('../LICENSE', import.meta.url), 'utf8');
  expect(own).toBe(text(template, 'LICENSE'));
});

describe.each(COMBINATIONS)('$title', ({ options }) => {
  const files = generate(template, options);

  it('mentions a provider only if it was chosen', () => {
    for (const [provider, pattern] of [
      ['google', /google/i],
      // Not the site github.com, nor the `github.` of GitHub Actions
      ['github', /passport-github|github\.provider|github\.stand-in|GITHUB_CLIENT|with GitHub/],
    ] as const) {
      const found = filesWith(files, pattern);
      if (options.providers.includes(provider)) expect(found).not.toEqual([]);
      else expect(found).toEqual([]);
    }
  });

  it.runIf(options.web === 'none')('has only the API, and nothing about a web app', () => {
    const folders = [...files.keys()]
      .filter((path) => path.includes('/'))
      .map((path) => {
        const [first = '', second = ''] = path.split('/');
        return first === 'apps' ? `${first}/${second}` : first;
      });
    expect(new Set(folders)).toEqual(new Set(['apps/api', 'docs', '.github']));
    const left =
      /WEB_APP|web-react|web-production|@angular|angular-eslint|\.angular|react-hooks|react-router|\.tsx|test:browser|playwright|theme\.css|theming|nginx\.conf|\bweb:|browser:|localhost:8080|^### (Angular|React)$/im;
    // The lockfile names optional packages of others.
    expect(filesWith(files, left).filter((path) => path !== 'pnpm-lock.yaml')).toEqual([]);
    expect(text(files, 'pnpm-lock.yaml')).not.toMatch(/^ {2}(e2e|theme|apps\/web)/m);
    expect(text(files, 'compose.yaml')).not.toContain('4200');
    expect(text(files, 'README.md')).not.toContain('\n## Web app\n');
    for (const path of ['README.md', 'AGENTS.md', 'docs/deployment.md']) {
      expect(text(files, path)).toContain('connect-a-frontend.md');
    }
  });

  it.runIf(options.web === 'none')('passes on addresses of one proxy to the API', () => {
    const compose = text(files, 'compose.production.yaml');
    expect(compose).toContain('TRUST_PROXY_HOPS: ${TRUST_PROXY_HOPS:-1}');
    expect(compose).toContain('- 127.0.0.1:${API_PORT:-3000}:3000');
    expect(text(files, 'docs/deployment.md')).toMatch(/\| TLS proxy, then API +\| `1`, set in/);
  });

  it('has the guide for other frontends only without a web app', () => {
    const found = filesWith(files, /connect-a-frontend/);
    if (options.web === 'none') expect(files.has('docs/connect-a-frontend.md')).toBe(true);
    else expect([...files.keys(), ...found]).not.toContain('docs/connect-a-frontend.md');
    if (options.web !== 'none') expect(found).toEqual([]);
  });

  it.skipIf(options.web === 'none')('has the chosen web app, and nothing of the other one', () => {
    const paths = [...files.keys()].filter((path) => path.startsWith('apps/'));
    expect(new Set(paths.map((path) => path.split('/')[1]))).toEqual(new Set(['api', 'web']));
    expect(files.has('apps/web/angular.json')).toBe(options.web === 'angular');
    expect(files.has('apps/web/vite.config.ts')).toBe(options.web === 'react');
    expect(filesWith(files, /WEB_APP|web-react|^### (Angular|React)$/m)).toEqual([]);

    const other =
      options.web === 'react'
        ? /@angular|angular-eslint|\.angular/
        : /react-router|react-hooks|react-dom|plugin-react|\.tsx/;
    // The Prisma CLI also depends on React.
    expect(filesWith(files, other).filter((path) => path !== 'pnpm-lock.yaml')).toEqual([]);
    const lockfile = text(files, 'pnpm-lock.yaml');
    expect(lockfile.includes("'@angular/core@")).toBe(options.web === 'angular');
    expect(lockfile.includes('  react-router@')).toBe(options.web === 'react');
  });

  it.skipIf(options.web === 'none')('allows inline styles only for Angular, in one policy', () => {
    const nginx = text(files, 'nginx.conf.template');
    const rule = options.web === 'angular' ? "'self' 'unsafe-inline'" : "'self'";
    expect(nginx).toContain(`; style-src ${rule}; img-src`);
    expect(filesWith(files, /style-src\.conf|\$style_src/)).toEqual([]);
  });

  it('has the admin pages only if they were chosen', () => {
    const found = filesWith(files, /admin\/(users|roles|audit)|admin-routes|app-pager|app-dialog/);
    const routes = { angular: 'app/app.routes.ts', react: 'auth/routes.tsx', none: '' };
    if (options.adminUi) expect(found).toContain(`apps/web/src/${routes[options.web]}`);
    else expect(found).toEqual([]);
    // The API is the same either way.
    expect(files.has('apps/api/src/users/users.controller.ts')).toBe(true);
  });

  it('uses the chosen mail server', () => {
    const env = envOf(files);
    const compose = text(files, 'compose.yaml');
    if (options.smtp) {
      expect(env).toMatchObject({ SMTP_HOST: 'smtp.example.com', SMTP_PORT: '465' });
      expect(compose).not.toMatch(/SMTP_HOST|^ {2}mailpit:/m);
    } else {
      expect(compose).toContain('SMTP_HOST: mailpit');
    }
    expect(compose).toContain('  mailpit-test:');
  });

  it('has the name of the project everywhere', () => {
    expect(JSON.parse(text(files, 'package.json'))).toMatchObject({ name: 'my-app' });
    expect(text(files, 'compose.yaml')).toContain('\nname: my-app\n');
    expect(text(files, 'compose.production.yaml')).toContain('\nname: my-app-production\n');
    if (options.web !== 'none') {
      const index = options.web === 'react' ? 'apps/web/index.html' : 'apps/web/src/index.html';
      expect(text(files, index)).toContain('<title>My App</title>');
    }
    expect(text(files, 'apps/api/src/mail/mail-theme.ts')).toContain("name: 'My App'");
    // Only links to the template are left.
    const link = /\[AuthTemplate\]|bugraOzd\/auth-template/g;
    for (const path of filesWith(files, /auth-?template/i)) {
      if (path === 'LICENSE-TEMPLATE') continue;
      expect(text(files, path).replaceAll(link, ''), path).not.toMatch(/auth-?template/i);
    }
  });

  it('keeps the license of the template, and claims none for the project', () => {
    expect(text(files, 'LICENSE-TEMPLATE')).toBe(text(template, 'LICENSE'));
    expect(files.has('LICENSE')).toBe(false);
    for (const [path, content] of files) {
      if (path.endsWith('package.json')) {
        expect(JSON.parse(content.toString('utf8')), path).not.toHaveProperty('license');
      }
    }
  });

  it('does not send reports about the project to the template', () => {
    expect(filesWith(files, /security\/advisories/)).toEqual([]);
    expect(text(files, 'docs/SECURITY.md')).toContain('There is no reporting process yet.');
  });

  it('has instructions for AI assistants that fit the project', () => {
    expect(text(files, 'CLAUDE.md')).toBe('@AGENTS.md\n');
    const instructions = text(files, 'AGENTS.md');
    expect(instructions).not.toMatch(/SPEC\.md|CONTRIBUTING|ai-setup|create-auth-starter/);

    const { packageManager, scripts } = JSON.parse(text(files, 'package.json')) as {
      packageManager: string;
      scripts: Record<string, string>;
    };
    expect(instructions).toContain(`npx ${packageManager}`);
    const guide = text(files, 'docs/add-feature.md');
    const named = [...`${instructions}${guide}`.matchAll(/^(?:pnpm|.*`pnpm) ([a-z][\w:]*)/gm)];
    expect(named.length).toBeGreaterThan(8);
    for (const [, script = ''] of named) {
      if (script !== 'install') expect(scripts).toHaveProperty([script]);
    }

    // The guide also names the files that it adds, so only the instructions are checked.
    const paths = [...instructions.matchAll(/`((?:apps|theme|e2e)\b[^`]*)`/g)].map(
      ([, path = '']) => path,
    );
    expect(paths.length).toBeGreaterThan(options.web === 'none' ? 4 : 8);
    for (const path of paths) {
      const exists = [...files.keys()].some((file) => file === path || file.startsWith(`${path}/`));
      expect(exists, path).toBe(true);
    }
  });

  it('links only to files that exist', () => {
    for (const [path, content] of files) {
      if (!path.endsWith('.md')) continue;
      for (const [, link = ''] of content.toString('utf8').matchAll(/\]\(([^)#]+)[^)]*\)/g)) {
        if (!/^https?:/.test(link))
          expect(files.has(posix.join(posix.dirname(path), link)), `${path}: ${link}`).toBe(true);
      }
    }
  });
});

// So the tests of a project need to run only once for both kinds of mail provider.
it.each(WEB_CHOICES)('changes no code of the apps for a mail server (%s)', (web) => {
  const mailpit = create({ web });
  const smtp = create({ web, smtp: { host: 'smtp.example.com', port: 587 } });
  const changed = [...mailpit.keys()].filter(
    (path) => !smtp.get(path)?.equals(mailpit.get(path) ?? Buffer.alloc(0)),
  );
  expect(changed.sort()).toEqual([
    '.env',
    '.env.example',
    '.github/workflows/ci.yml',
    'README.md',
    'compose.yaml',
    'docs/switch-mail-provider.md',
  ]);
  expect(smtp.size).toBe(mailpit.size);
});

// So the choice `api` in cli.yml tests one project for each choice of providers.
it.each(COMBINATIONS)('has an API that depends only on the providers: $title', ({ options }) => {
  const apiOf = (files: Files) =>
    [...files]
      .filter(([path]) => path.startsWith('apps/api/'))
      // They compare the mails with the web app, or say that a test does.
      .filter(([path]) => options.web !== 'none' || !path.includes('/mail/mail-theme.'))
      .map(([path, content]) => [path, content.toString('base64')])
      .sort();
  const tested = create({ web: 'react', adminUi: true, providers: options.providers });
  expect(apiOf(generate(template, options))).toEqual(apiOf(tested));
});

describe('.env', () => {
  it('has random secrets that differ between projects', () => {
    const [first, second] = [envOf(create()), envOf(create())];
    for (const env of [first, second]) {
      expect(env.JWT_ACCESS_SECRET).toMatch(/^[0-9a-f]{64}$/);
      expect(env.POSTGRES_PASSWORD).toMatch(/^[0-9a-f]{48}$/);
      expect(env.DATABASE_URL).toContain(`:${env.POSTGRES_PASSWORD ?? '-'}@`);
    }
    expect(first.JWT_ACCESS_SECRET).not.toBe(second.JWT_ACCESS_SECRET);
    expect(first.POSTGRES_PASSWORD).not.toBe(second.POSTGRES_PASSWORD);
  });

  it('is ignored by Git, and its secrets are in no other file', () => {
    const files = create();
    const { JWT_ACCESS_SECRET, POSTGRES_PASSWORD } = envOf(files);
    expect(text(files, '.gitignore').split('\n')).toContain('.env');
    for (const secret of [JWT_ACCESS_SECRET, POSTGRES_PASSWORD]) {
      expect(filesWith(files, new RegExp(secret ?? '^'))).toEqual(['.env']);
    }
    expect(text(files, '.env.example')).toContain('change-me');
    expect(Object.values(envOf(files)).join()).not.toContain('change-me');
  });

  it('has the answers', () => {
    const env = envOf(create({ adminEmail: 'me@example.org', mailFrom: 'hello@example.org' }));
    expect(env).toMatchObject({
      SEED_ADMIN_EMAIL: 'me@example.org',
      MAIL_FROM: 'hello@example.org',
      GOOGLE_CLIENT_ID: '',
      GITHUB_CLIENT_SECRET: '',
    });
  });
});

describe('Project', () => {
  const project = () => new Project(new Map([['a.txt', Buffer.from('one\ntwo\ntwo\n')]]));

  it('refuses a change that does not fit the template', () => {
    expect(() => {
      project().replace('a.txt', 'two', 'three');
    }).toThrow('a.txt: expected "two" 1 time(s), found 2');
    expect(() => {
      project().replace('a.txt', 'four', 'three');
    }).toThrow('found 0');
    expect(() => {
      project().removeLines('a.txt', 'two', 1);
    }).toThrow('found 2');
    expect(() => {
      project().cut('a.txt', 'one', 'four');
    }).toThrow('expected "four"');
    expect(() => {
      project().remove('b/');
    }).toThrow('b/ is not in the template');
  });
});
