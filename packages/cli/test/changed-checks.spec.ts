import { describe, expect, it } from 'vitest';
import { chooseChecks, hasTestedMerge, outputsOf } from '../scripts/changed-checks.ts';

const API = 'apps/api/src/main.ts';
const ANGULAR = 'apps/web/src/app/app.ts';
const REACT = 'apps/web-react/src/app.tsx';

const ONLY_FORMAT = {
  format: 'true',
  code: 'false',
  'api-tests': 'false',
  compose: 'false',
  production: 'false',
  'project-files': 'false',
  projects: 'false',
  build: '',
  'browser-tests': '[]',
  browser: '[]',
  image: '[]',
};
const EVERYTHING = {
  format: 'true',
  code: 'true',
  'api-tests': 'true',
  compose: 'true',
  production: 'true',
  'project-files': 'true',
  projects: 'true',
  build:
    '--filter ./apps/api --filter ./apps/web --filter ./apps/web-react --filter ./packages/cli',
  'browser-tests': '["web","web-react"]',
  browser: '["web","web-react"]',
  image: '["web","web-react"]',
};
const FOR_ANGULAR = {
  ...ONLY_FORMAT,
  'project-files': 'true',
  projects: 'true',
  code: 'true',
  compose: 'true',
  production: 'true',
  build: '--filter ./apps/web',
  'browser-tests': '["web"]',
  browser: '["web"]',
  image: '["web"]',
};

const outputs = (files: string[] | null, on: 'pull-request' | 'main' = 'pull-request') =>
  outputsOf(chooseChecks(files, on));

describe('a pull request', () => {
  it.each([
    ['SPEC.md'],
    ['packages/cli/PUBLISHING.md'],
    ['docs/comparison.md'],
    ['docs/images/login.png'],
    ['.github/ISSUE_TEMPLATE/config.yml'],
  ])('needs no other check than the format for %s, which projects do not get', (file) => {
    expect(outputs([file])).toEqual(ONLY_FORMAT);
  });

  it.each([['README.md'], ['AGENTS.md'], ['docs/theming.md'], ['docs/new.md'], ['LICENSE']])(
    'checks the files of projects for %s, which the CLI copies',
    (file) => {
      expect(outputs([file])).toEqual({ ...ONLY_FORMAT, 'project-files': 'true' });
    },
  );

  it('compares the license of the CLI', () => {
    expect(outputs(['packages/cli/LICENSE'])).toEqual({ ...ONLY_FORMAT, 'project-files': 'true' });
  });

  it.each([
    [ANGULAR, FOR_ANGULAR],
    [
      REACT,
      {
        ...ONLY_FORMAT,
        'project-files': 'true',
        projects: 'true',
        code: 'true',
        build: '--filter ./apps/web-react',
        'browser-tests': '["web-react"]',
        browser: '["web-react"]',
        image: '["web-react"]',
      },
    ],
    [
      API,
      {
        ...EVERYTHING,
        build: '--filter ./apps/api',
        browser: '[]',
      },
    ],
    [
      'theme/theme.css',
      {
        ...EVERYTHING,
        'api-tests': 'false',
        build: '--filter ./apps/web --filter ./apps/web-react',
      },
    ],
    [
      'e2e/tests/session.spec.ts',
      {
        ...ONLY_FORMAT,
        'project-files': 'true',
        projects: 'true',
        code: 'true',
        'browser-tests': '["web","web-react"]',
        browser: '["web","web-react"]',
        image: '["web","web-react"]',
      },
    ],
    ['e2e/screenshots/capture.spec.ts', { ...ONLY_FORMAT, code: 'true' }],
    [
      'packages/cli/src/cli.ts',
      {
        ...ONLY_FORMAT,
        'project-files': 'true',
        projects: 'true',
        code: 'true',
        build: '--filter ./packages/cli',
      },
    ],
    [
      'Dockerfile',
      {
        ...ONLY_FORMAT,
        compose: 'true',
        production: 'true',
        'project-files': 'true',
        projects: 'true',
        'browser-tests': '["web","web-react"]',
        image: '["web","web-react"]',
      },
    ],
    [
      'nginx.conf.template',
      {
        ...ONLY_FORMAT,
        production: 'true',
        'project-files': 'true',
        'browser-tests': '["web","web-react"]',
        image: '["web","web-react"]',
      },
    ],
    [
      'compose.yaml',
      { ...ONLY_FORMAT, compose: 'true', 'project-files': 'true', projects: 'true' },
    ],
    ['compose.production.yaml', { ...ONLY_FORMAT, production: 'true', 'project-files': 'true' }],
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
    expect(outputs(['compose.yaml', 'README.md'])).toEqual(outputs(['compose.yaml']));
    expect(outputs([ANGULAR, REACT])).toMatchObject({
      'api-tests': 'false',
      browser: '["web","web-react"]',
      image: '["web","web-react"]',
    });
  });

  it.each([[null], [[]]])('runs everything without a list of files (%j)', (files) => {
    expect(outputs(files)).toEqual(EVERYTHING);
    expect(outputs(files, 'main')).toEqual(EVERYTHING);
  });
});

describe('main', () => {
  it('runs only the small checks for documents, and everything for all other changes', () => {
    expect(outputs(['SPEC.md'], 'main')).toEqual(ONLY_FORMAT);
    expect(outputs([ANGULAR, 'README.md'], 'main')).toEqual(EVERYTHING);
  });

  it('skips what the pull request has tested, if that included the last commit on main', () => {
    const at = (time: string) => ({ created_at: `2026-01-01T${time}Z` });
    const arrivals = [at('10:00:00')];
    expect(hasTestedMerge([at('10:05:00')], arrivals)).toBe(true);
    expect(hasTestedMerge([at('09:00:00'), at('10:05:00')], arrivals)).toBe(true);
    // Before that commit, or so soon after it that GitHub may have used the older one.
    expect(hasTestedMerge([at('09:59:00')], arrivals)).toBe(false);
    expect(hasTestedMerge([at('10:00:30')], arrivals)).toBe(false);
    // No passed run, or no way to know when the commit arrived.
    expect(hasTestedMerge([], arrivals)).toBe(false);
    expect(hasTestedMerge([at('10:05:00')], [])).toBe(false);
  });
});
