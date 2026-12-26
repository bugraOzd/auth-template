import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { removeWorkspacePackage } from '../src/lockfile.ts';
import { type Files, Project } from '../src/project.ts';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));

/** About the template and not about a project made from it. */
const EXCLUDED = [
  'packages/',
  '.github/workflows/cli.yml',
  'CLAUDE.md',
  'SPEC.md',
  'CONTRIBUTING.md',
  'docs/OPEN_QUESTIONS.md',
  'docs/ai-setup.md',
  'docs/comparison.md',
  'docs/images/',
  '.github/ISSUE_TEMPLATE/',
  'apps/web/screenshots/',
  'apps/web/playwright.screenshots.config.ts',
];

/** The committed files of this repository, as they are on disk, without those listed above. */
export function collectTemplate(): Files {
  const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' });
  const files: Files = new Map();
  for (const path of tracked.split('\0').filter(Boolean)) {
    const excluded = EXCLUDED.some((entry) =>
      entry.endsWith('/') ? path.startsWith(entry) : path === entry,
    );
    if (!excluded) files.set(path, readFileSync(join(ROOT, path)));
  }
  const template = new Project(files);
  removeWorkspacePackage(template, 'packages/cli');
  template.removeLines('apps/web/package.json', '"screenshots"', 1);
  template.replace(
    'apps/web/tsconfig.e2e.json',
    '["playwright*.config.ts", "e2e/**/*.ts", "screenshots/**/*.ts"]',
    '["playwright.config.ts", "e2e/**/*.ts"]',
  );
  return template.files;
}
