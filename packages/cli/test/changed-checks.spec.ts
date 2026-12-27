import { describe, expect, it } from 'vitest';
import { chooseChecks, type Mode, outputsOf } from '../scripts/changed-checks.ts';

const API = 'apps/api/src/main.ts';
const ANGULAR = 'apps/web/src/app/app.ts';
const REACT = 'apps/web-react/src/app.tsx';

const NOTHING = {
  code: 'false',
  'api-tests': 'false',
  compose: 'false',
  production: 'false',
  'project-files': 'false',
  start: 'false',
  build: '',
  browser: '',
  image: '',
  projects: '[]',
  'admin-ui': '["--admin-ui","--no-admin-ui"]',
};
const EVERYTHING = {
  code: 'true',
  'api-tests': 'true',
  compose: 'true',
  production: 'true',
  'project-files': 'true',
  start: 'true',
  build:
    '--filter ./apps/api --filter ./apps/web --filter ./apps/web-react --filter ./packages/cli',
  browser: 'web web-react',
  image: 'web web-react',
  projects: '["angular","react"]',
  'admin-ui': '["--admin-ui","--no-admin-ui"]',
};
const FOR_ANGULAR = {
  ...NOTHING,
  code: 'true',
  compose: 'true',
  production: 'true',
  build: '--filter ./apps/api --filter ./apps/web',
  browser: 'web',
  image: 'web',
  projects: '["angular"]',
};

const outputs = (files: string[] | null, mode: Mode = 'pull-request') =>
  outputsOf(chooseChecks(files, mode));

describe('a pull request', () => {
  it.each([
    ['SPEC.md'],
    ['packages/cli/PUBLISHING.md'],
    ['docs/comparison.md'],
    ['docs/images/login.png'],
    ['.github/ISSUE_TEMPLATE/config.yml'],
  ])('needs no other check than the format for %s, which projects do not get', (file) => {
    expect(outputs([file])).toEqual(NOTHING);
  });

  it.each([['README.md'], ['AGENTS.md'], ['docs/theming.md'], ['docs/new.md'], ['LICENSE']])(
    'checks the files of projects for %s, which the CLI copies',
    (file) => {
      expect(outputs([file])).toEqual({ ...NOTHING, 'project-files': 'true' });
    },
  );

  it('compares the license of the CLI', () => {
    expect(outputs(['packages/cli/LICENSE'])).toEqual({ ...NOTHING, 'project-files': 'true' });
  });

  it.each([
    [ANGULAR, FOR_ANGULAR],
    [
      REACT,
      {
        ...NOTHING,
        code: 'true',
        start: 'true',
        build: '--filter ./apps/api --filter ./apps/web-react',
        browser: 'web-react',
        image: 'web-react',
        projects: '["react"]',
      },
    ],
    [
      API,
      {
        ...EVERYTHING,
        'project-files': 'false',
        build: '--filter ./apps/api',
        image: '',
        projects: '["react"]',
        'admin-ui': '["--admin-ui"]',
      },
    ],
    [
      'theme/theme.css',
      {
        ...EVERYTHING,
        'api-tests': 'false',
        'project-files': 'false',
        build: '--filter ./apps/api --filter ./apps/web --filter ./apps/web-react',
      },
    ],
    [
      'e2e/tests/session.spec.ts',
      {
        ...NOTHING,
        code: 'true',
        build: '--filter ./apps/api',
        browser: 'web web-react',
        image: 'web web-react',
        projects: '["angular","react"]',
      },
    ],
    ['e2e/screenshots/capture.spec.ts', { ...NOTHING, code: 'true' }],
    [
      'packages/cli/src/cli.ts',
      {
        ...NOTHING,
        code: 'true',
        start: 'true',
        build: '--filter ./packages/cli',
        projects: '["angular","react"]',
      },
    ],
    [
      'Dockerfile',
      {
        ...NOTHING,
        compose: 'true',
        production: 'true',
        'project-files': 'true',
        start: 'true',
        build: '--filter ./apps/api',
        image: 'web web-react',
      },
    ],
    [
      'nginx.conf.template',
      {
        ...NOTHING,
        production: 'true',
        'project-files': 'true',
        build: '--filter ./apps/api',
        image: 'web web-react',
      },
    ],
    ['compose.yaml', { ...NOTHING, compose: 'true', 'project-files': 'true', start: 'true' }],
    ['compose.production.yaml', { ...NOTHING, production: 'true', 'project-files': 'true' }],
  ])('runs what depends on %s', (file, expected) => {
    expect(outputs([file])).toEqual(expected);
  });

  it.each([
    ['pnpm-lock.yaml'],
    ['package.json'],
    ['eslint.config.js'],
    ['.env.example'],
    ['.github/workflows/ci.yml'],
    ['packages/cli/scripts/changed-checks.ts'],
    ['apps/web-vue/index.html'],
    ['docs/example.ts'],
  ])('runs everything for %s, which is shared or unknown', (file) => {
    expect(outputs([file])).toEqual(EVERYTHING);
    expect(outputs(['SPEC.md', ANGULAR, file])).toEqual(EVERYTHING);
  });

  it('adds up the checks of all files', () => {
    expect(outputs([ANGULAR, 'SPEC.md'])).toEqual(FOR_ANGULAR);
    expect(outputs([ANGULAR, 'README.md'])).toEqual({ ...FOR_ANGULAR, 'project-files': 'true' });
    expect(outputs([ANGULAR, REACT])).toMatchObject({
      'api-tests': 'false',
      browser: 'web web-react',
      projects: '["angular","react"]',
    });
  });

  it('tests all projects of a web app that changes together with the API', () => {
    expect(outputs([API, ANGULAR])).toMatchObject({
      projects: '["angular"]',
      'admin-ui': '["--admin-ui","--no-admin-ui"]',
    });
  });

  it.each([[null], [[]]])('runs everything without a list of files (%j)', (files) => {
    for (const mode of ['pull-request', 'main', 'rest', 'all'] as const) {
      expect(outputs(files, mode)).toEqual(EVERYTHING);
    }
  });
});

describe('main', () => {
  it('repeats only the small checks for documents, and leaves nothing for later', () => {
    expect(outputs(['SPEC.md'], 'main')).toEqual(NOTHING);
    expect(outputs(['README.md'], 'main')).toEqual({ ...NOTHING, 'project-files': 'true' });
    expect(outputs(['SPEC.md', 'README.md'], 'rest')).toEqual(NOTHING);
  });

  it('runs everything for all other changes', () => {
    expect(outputs([ANGULAR, 'README.md'], 'main')).toEqual(EVERYTHING);
  });

  it('runs the rest of what a pull request has left out', () => {
    expect(outputs([ANGULAR], 'rest')).toMatchObject({ start: 'true', projects: '["react"]' });
    expect(outputs([REACT], 'rest')).toMatchObject({ start: 'false', projects: '["angular"]' });
    expect(outputs([API], 'rest')).toMatchObject({ start: 'false', projects: '[]' });
    expect(outputs([API, 'README.md'], 'rest')).toMatchObject({ projects: '[]' });
    expect(outputs([API, ANGULAR], 'rest')).toMatchObject({ projects: '["react"]' });
    expect(outputs(['pnpm-lock.yaml'], 'rest')).toEqual(NOTHING);
  });
});

it('can run everything on request', () => {
  expect(outputs(['SPEC.md'], 'all')).toEqual(EVERYTHING);
});
