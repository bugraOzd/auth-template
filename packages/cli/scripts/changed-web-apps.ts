// Prints which web apps the CI has to test, as outputs of a step in GitHub Actions. With --rest,
// prints those that the pull request of a merge commit has not tested.
import { execFileSync } from 'node:child_process';
import { type WebApp, WEB_APPS } from '../src/options.ts';

const FOLDERS: Record<WebApp, string> = { angular: 'web', react: 'web-react' };

/** Only a change inside the folder of a web app leaves the other one alone. */
export function changedWebApps(files: readonly string[]): readonly WebApp[] {
  const changed = WEB_APPS.filter((app) =>
    files.some((file) => file.startsWith(`apps/${FOLDERS[app]}/`)),
  );
  const isInsideOne = files.every((file) =>
    changed.some((app) => file.startsWith(`apps/${FOLDERS[app]}/`)),
  );
  return isInsideOne && changed.length > 0 ? changed : WEB_APPS;
}

/** What a merge commit adds to its first parent. For a pull request, GitHub creates one. */
function mergedFiles(): string[] | null {
  const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' });
  if (git('rev-list', '--parents', '--max-count=1', 'HEAD').trim().split(' ').length !== 3) {
    return null;
  }
  // Without renames, a file that moves from one web app to the other counts for both.
  const names = git('diff', '--name-only', '--no-renames', '-z', 'HEAD^1', 'HEAD');
  return names.split('\0').filter(Boolean);
}

if (import.meta.main) {
  const files = mergedFiles();
  let apps = files ? changedWebApps(files) : WEB_APPS;
  // Without a merge there was no pull request, so nothing has been tested.
  if (process.argv.includes('--rest') && files) {
    const tested = apps;
    apps = WEB_APPS.filter((app) => !tested.includes(app));
  }
  console.log(`apps=${JSON.stringify(apps)}`);
  console.log(`folders=${apps.map((app) => FOLDERS[app]).join(' ')}`);
}
