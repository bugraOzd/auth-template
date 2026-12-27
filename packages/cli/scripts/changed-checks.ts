// Prints which checks the CI has to run, as outputs of a step in GitHub Actions:
//   (nothing)  a pull request: what its changes can affect
//   --main     a merge into main: everything, or only the small checks if it changes only documents
//   --rest     a merge into main: what its pull request has not run, or nothing for documents
//   --all      everything
import { execFileSync } from 'node:child_process';
import { type WebApp, WEB_APPS } from '../src/options.ts';
import { isTemplateFile } from './template-files.ts';

const FOLDERS: Record<WebApp, string> = { angular: 'web', react: 'web-react' };

/** The format check is not listed, because it always runs. */
type Check =
  | 'code' // lint, types and all unit tests, some of which read files of other packages
  | 'api-tests'
  | 'compose' // compose.yaml, with the Angular app
  | 'production' // compose.production.yaml, with the Angular app
  | 'project-files' // unit tests of the CLI, and the format of the files in created projects
  | 'start' // compose.yaml of a created project, with the React app
  | `build:${string}`
  | `browser:${WebApp}` // against the dev server
  | `image:${WebApp}` // the browser tests against nginx
  | `project:${WebApp}` // the checks of created projects, with and without admin pages
  | 'project:api'; // only one project for each choice of login providers

const forEachApp = (...checks: ('browser' | 'image' | 'project')[]): Check[] =>
  WEB_APPS.flatMap((app) => checks.map((check): Check => `${check}:${app}`));

const webApp = (app: WebApp): Check[] => [
  'code',
  `build:apps/${FOLDERS[app]}`,
  `browser:${app}`,
  `image:${app}`,
  `project:${app}`,
];

const ALL: readonly Check[] = [
  'code',
  'api-tests',
  'compose',
  'production',
  'project-files',
  'start',
  'build:apps/api',
  'build:packages/cli',
  ...WEB_APPS.map((app): Check => `build:apps/${FOLDERS[app]}`),
  ...forEachApp('browser', 'image', 'project'),
];

/** The first match counts. A folder ends with `/`. A path without a match needs all checks. */
const AREAS: readonly (readonly [paths: readonly string[], checks: readonly Check[]])[] = [
  // Decides what runs, like the workflows.
  [['packages/cli/scripts/changed-checks.ts'], ALL],
  [
    ['apps/api/'],
    [
      'code',
      'api-tests',
      'build:apps/api',
      'compose',
      'production',
      'start',
      // Not `image`: nginx passes requests on, which `production` checks.
      ...forEachApp('browser'),
      // A unit test of the CLI shows that only the login providers change the API of a project.
      'project:api',
    ],
  ],
  [['apps/web/'], [...webApp('angular'), 'compose', 'production']],
  [['apps/web-react/'], [...webApp('react'), 'start']],
  [['theme/'], [...WEB_APPS.flatMap(webApp), 'compose', 'production', 'start']],
  // Created projects do not get these.
  [['e2e/screenshots/', 'e2e/playwright.screenshots.config.ts'], ['code']],
  [['e2e/'], ['code', ...forEachApp('browser', 'image', 'project')]],
  [['packages/cli/'], ['code', 'build:packages/cli', 'start', ...forEachApp('project')]],
  [
    ['Dockerfile', '.dockerignore'],
    ['project-files', 'compose', 'production', 'start', ...forEachApp('image')],
  ],
  [['nginx.conf.template'], ['project-files', 'production', ...forEachApp('image')]],
  [['compose.yaml'], ['project-files', 'compose', 'start']],
  [['compose.production.yaml'], ['project-files', 'production']],
];

/** Texts and pictures that no app reads. */
const DOCUMENT =
  /^([^/]+\.md|docs\/.+\.md|docs\/images\/.+|packages\/cli\/[^/]+\.md|\.github\/ISSUE_TEMPLATE\/.+)$/;
/** A test compares the two. */
const LICENSES = ['LICENSE', 'packages/cli/LICENSE'];

const isDocument = (file: string) => DOCUMENT.test(file) || LICENSES.includes(file);

function checksOf(file: string): readonly Check[] {
  if (isDocument(file)) {
    // The CLI edits the documents that it copies into projects.
    return LICENSES.includes(file) || isTemplateFile(file) ? ['project-files'] : [];
  }
  const area = AREAS.find(([paths]) =>
    paths.some((path) => (path.endsWith('/') ? file.startsWith(path) : file === path)),
  );
  return area ? area[1] : ALL;
}

const projectsOf = (checks: ReadonlySet<Check>) =>
  WEB_APPS.filter((app) => checks.has(`project:${app}`));

export type Mode = 'pull-request' | 'main' | 'rest' | 'all';

/** Without a list of files, nothing is known about the change. */
export function chooseChecks(files: readonly string[] | null, mode: Mode): ReadonlySet<Check> {
  if (mode === 'all' || !files || files.length === 0) return new Set(ALL);
  const affected = new Set(files.flatMap(checksOf));
  if (mode === 'pull-request') return affected;
  if (files.every(isDocument)) return new Set(mode === 'main' ? affected : []);
  if (mode === 'main') return new Set(ALL);
  // The projects that a change of the API leaves out have the same API, so they do not run later.
  const skipsProjects = affected.has('project:api') && projectsOf(affected).length === 0;
  return new Set(
    ALL.filter((check) => !affected.has(check) && !(skipsProjects && check.startsWith('project:'))),
  );
}

export function outputsOf(checks: ReadonlySet<Check>): Record<string, string> {
  const appsWith = (check: 'browser' | 'image') =>
    WEB_APPS.filter((app) => checks.has(`${check}:${app}`));
  const folders = (apps: readonly WebApp[]) => apps.map((app) => FOLDERS[app]).join(' ');
  const [browser, image] = [appsWith('browser'), appsWith('image')];

  const packages = ['apps/api', ...WEB_APPS.map((app) => `apps/${FOLDERS[app]}`), 'packages/cli'];
  // The browser tests start the built API.
  const needsApi = browser.length + image.length > 0;
  const built = packages.filter(
    (path) => checks.has(`build:${path}`) || (path === 'apps/api' && needsApi),
  );
  // All projects of one web app also cover the API.
  const projects = projectsOf(checks);
  const onlyApi = projects.length === 0 && checks.has('project:api');
  return {
    ...Object.fromEntries(
      (['code', 'api-tests', 'compose', 'production', 'project-files', 'start'] as const).map(
        (check) => [check, String(checks.has(check))],
      ),
    ),
    build: built.map((path) => `--filter ./${path}`).join(' '),
    browser: folders(browser),
    image: folders(image),
    projects: JSON.stringify(onlyApi ? ['react'] : projects),
    // The browser tests of the admin pages use more of the API.
    'admin-ui': JSON.stringify(onlyApi ? ['--admin-ui'] : ['--admin-ui', '--no-admin-ui']),
  };
}

/** What a merge commit adds to its first parent. For a pull request, GitHub creates one. */
function mergedFiles(): string[] | null {
  const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' });
  const [, ...parents] = git('rev-list', '--parents', '--max-count=1', 'HEAD').trim().split(' ');
  if (parents.length !== 2) return null;
  // One push can bring more than this merge.
  const before = process.env['BEFORE'];
  if (before && before !== parents[0]) return null;
  // Without renames, a file that moves from one area to another counts for both.
  const names = git('diff', '--name-only', '--no-renames', '-z', 'HEAD^1', 'HEAD');
  return names.split('\0').filter(Boolean);
}

if (import.meta.main) {
  const mode = (['main', 'rest', 'all'] as const).find((name) => process.argv[2] === `--${name}`);
  if (process.argv[2] && !mode) throw new Error(`Unknown option ${process.argv[2]}`);
  const outputs = outputsOf(chooseChecks(mergedFiles(), mode ?? 'pull-request'));
  for (const [name, value] of Object.entries(outputs)) console.log(`${name}=${value}`);
}
