import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pruneLockfile, removeLockedImporter } from '../src/lockfile.ts';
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
  'docs/add-to-react-app.md',
  'docs/ai-setup.md',
  'docs/comparison.md',
  'docs/images/',
  '.github/ISSUE_TEMPLATE/',
  'e2e/screenshots/',
  'e2e/playwright.screenshots.config.ts',
];

/** Whether projects get this file. */
export function isTemplateFile(path: string): boolean {
  return !EXCLUDED.some((entry) => (entry.endsWith('/') ? path.startsWith(entry) : path === entry));
}

/** The committed files of this repository, as they are on disk, without those listed above. */
export function collectTemplate(): Files {
  const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' });
  const files: Files = new Map();
  for (const path of tracked.split('\0').filter(Boolean)) {
    if (isTemplateFile(path)) files.set(path, readFileSync(join(ROOT, path)));
  }
  const template = new Project(files);
  removeLockedImporter(template, 'packages/cli');
  pruneLockfile(template);
  template.removeLines('pnpm-workspace.yaml', '- packages/*', 1);
  template.removeLines('e2e/package.json', '"screenshots"', 1);
  template.replace(
    'e2e/tsconfig.json',
    '["playwright*.config.ts", "tests/**/*.ts", "screenshots/**/*.ts"]',
    '["playwright.config.ts", "tests/**/*.ts"]',
  );
  return template.files;
}
