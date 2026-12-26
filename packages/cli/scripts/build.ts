// Compiles the CLI and puts the template next to it.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PACKED_GITIGNORE } from '../src/disk.ts';
import { collectTemplate } from './template-files.ts';

const PACKAGE = fileURLToPath(new URL('../', import.meta.url));
const DIST = join(PACKAGE, 'dist');

rmSync(DIST, { recursive: true, force: true });
execFileSync('node', ['node_modules/typescript/bin/tsc', '-p', 'tsconfig.build.json'], {
  cwd: PACKAGE,
  stdio: 'inherit',
});
for (const [path, content] of collectTemplate()) {
  const target = join(DIST, 'template', path.replace('.gitignore', PACKED_GITIGNORE));
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, content);
}
