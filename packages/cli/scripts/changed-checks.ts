// Prints which checks the CI has to run, as outputs of a step in GitHub Actions:
//   (nothing)  a pull request: what its changes can affect
//   --main     a push to main: nothing if the pull request has tested the same code. Otherwise
//              everything, or only the small checks for documents
import { execFileSync } from 'node:child_process';
import { type WebApp, WEB_APPS } from '../src/options.ts';
import { isTemplateFile } from './template-files.ts';

const FOLDERS: Record<WebApp, string> = { angular: 'web', react: 'web-react' };

type Check =
  | 'format'
  | 'code' // lint, types and all unit tests, some of which read files of other packages
  | 'api-tests'
  | 'compose' // compose.yaml, with the Angular app
  | 'production' // compose.production.yaml, with the Angular app
  | 'project-files' // unit tests of the CLI, and the format of the files in created projects
  | 'projects' // the checks of created projects, and the start of one with Docker
  | `build:${string}`
  | `browser:${WebApp}` // against the dev server
  | `image:${WebApp}`; // the browser tests against nginx

const forEachApp = (...checks: ('browser' | 'image')[]): Check[] =>
  WEB_APPS.flatMap((app) => checks.map((check): Check => `${check}:${app}`));

const webApp = (app: WebApp): Check[] => [
  'code',
  `build:apps/${FOLDERS[app]}`,
  `browser:${app}`,
  `image:${app}`,
  'project-files',
  'projects',
];

const ALL: readonly Check[] = [
  'format',
  'code',
  'api-tests',
  'compose',
  'production',
  'project-files',
  'projects',
  'build:apps/api',
  'build:packages/cli',
  ...WEB_APPS.map((app): Check => `build:apps/${FOLDERS[app]}`),
  ...forEachApp('browser', 'image'),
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
      'project-files',
      'projects',
      // Not `browser` too: these are the same tests, and the web apps have not changed.
      ...forEachApp('image'),
    ],
  ],
  [['apps/web/'], [...webApp('angular'), 'compose', 'production']],
  [['apps/web-react/'], webApp('react')],
  [['theme/'], [...WEB_APPS.flatMap(webApp), 'compose', 'production']],
  // Created projects do not get these.
  [['e2e/screenshots/', 'e2e/playwright.screenshots.config.ts'], ['code']],
  [['e2e/'], ['code', ...forEachApp('browser', 'image'), 'project-files', 'projects']],
  [['packages/cli/'], ['code', 'build:packages/cli', 'project-files', 'projects']],
  [
    ['Dockerfile', '.dockerignore'],
    ['project-files', 'projects', 'compose', 'production', ...forEachApp('image')],
  ],
  [['nginx.conf.template'], ['project-files', 'production', ...forEachApp('image')]],
  [['compose.yaml'], ['project-files', 'projects', 'compose']],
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

/** Without a list of files, nothing is known about the change. */
export function chooseChecks(
  files: readonly string[] | null,
  on: 'pull-request' | 'main',
): ReadonlySet<Check> {
  if (!files || files.length === 0) return new Set(ALL);
  if (on === 'main' && !files.every(isDocument)) return new Set(ALL);
  return new Set<Check>(['format', ...files.flatMap(checksOf)]);
}

export function outputsOf(checks: ReadonlySet<Check>): Record<string, string> {
  const appsWith = (check: 'browser' | 'image') =>
    WEB_APPS.filter((app) => checks.has(`${check}:${app}`));
  const folders = (apps: readonly WebApp[]) => JSON.stringify(apps.map((app) => FOLDERS[app]));
  const [browser, image] = [appsWith('browser'), appsWith('image')];

  const packages = ['apps/api', ...WEB_APPS.map((app) => `apps/${FOLDERS[app]}`), 'packages/cli'];
  const built = packages.filter((path) => checks.has(`build:${path}`));
  return {
    ...Object.fromEntries(
      (
        [
          'format',
          'code',
          'api-tests',
          'compose',
          'production',
          'project-files',
          'projects',
        ] as const
      ).map((check) => [check, String(checks.has(check))]),
    ),
    build: built.map((path) => `--filter ./${path}`).join(' '),
    // One job for each web app that has any browser tests
    'browser-tests': folders(
      WEB_APPS.filter((app) => browser.includes(app) || image.includes(app)),
    ),
    browser: folders(browser),
    image: folders(image),
  };
}

const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim();

/** What a merge commit adds to its first parent. For a pull request, GitHub creates one. */
function mergedFiles(): string[] | null {
  const [, ...parents] = git('rev-list', '--parents', '--max-count=1', 'HEAD').split(' ');
  if (parents.length !== 2) return null;
  // One push can bring more than this merge.
  const before = process.env['BEFORE'];
  if (before && before !== parents[0]) return null;
  // Without renames, a file that moves from one area to another counts for both.
  const names = git('diff', '--name-only', '--no-renames', '-z', 'HEAD^1', 'HEAD');
  return names.split('\0').filter(Boolean);
}

export interface Run {
  created_at: string;
}

/** GitHub needs a moment to merge a pull request with a new commit on main for its test. */
const MARGIN_MS = 60_000;

/**
 * Whether a passed run of the pull request has tested the merge with the commit that main was at.
 * That is so if it started after this commit arrived.
 */
export function hasTestedMerge(passed: readonly Run[], arrivals: readonly Run[]): boolean {
  const time = (run: Run) => Date.parse(run.created_at);
  const arrival = Math.min(...arrivals.map(time));
  return arrivals.length > 0 && passed.some((run) => time(run) > arrival + MARGIN_MS);
}

/** Whether main has exactly the code that the pull request of this merge has tested. */
async function isTested(): Promise<boolean> {
  // Someone who merges on a computer can change files in the merge.
  if (git('show', '--no-patch', '--format=%ce', 'HEAD') !== 'noreply@github.com') return false;
  const runs = async (commit: string, filter: string) => {
    const { GITHUB_API_URL, GITHUB_REPOSITORY, GITHUB_TOKEN } = process.env;
    const response = await fetch(
      `${GITHUB_API_URL ?? ''}/repos/${GITHUB_REPOSITORY ?? ''}/actions/workflows/ci.yml/runs?head_sha=${git('rev-parse', commit)}&${filter}`,
      { headers: { Authorization: `Bearer ${GITHUB_TOKEN ?? ''}` } },
    );
    if (!response.ok) throw new Error(`GitHub answered ${String(response.status)}`);
    return ((await response.json()) as { workflow_runs: Run[] }).workflow_runs;
  };
  return hasTestedMerge(
    await runs('HEAD^2', 'event=pull_request&status=success'),
    await runs('HEAD^1', 'event=push&branch=main'),
  );
}

if (import.meta.main) {
  const option = process.argv[2];
  if (option && option !== '--main') throw new Error(`Unknown option ${option}`);
  const files = mergedFiles();
  let checks = chooseChecks(files, option ? 'main' : 'pull-request');
  if (option && files) {
    try {
      if (await isTested()) checks = new Set();
    } catch (error) {
      console.error(
        'Could not look for the run of the pull request, so nothing is skipped.',
        error,
      );
    }
  }
  for (const [name, value] of Object.entries(outputsOf(checks))) console.log(`${name}=${value}`);
}
