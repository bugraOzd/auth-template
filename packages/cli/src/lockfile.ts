import type { Project } from './project.ts';

const LOCKFILE = 'pnpm-lock.yaml';

/*
 * The lockfile has to match the package.json files, because the Dockerfile and CI install with
 * --frozen-lockfile. CI of the template checks that pnpm would write the same file.
 */

/** Removes a package that nothing but one workspace package depends on. */
export function removeLockedPackage(project: Project, name: string): void {
  const key = name.startsWith('@') ? `'${name}` : name;
  const quote = name.startsWith('@') ? "'" : '';
  // Under `importers`, then under `packages` and `snapshots`
  removeBlocks(project, `      ${key}${quote}:\n`, 8, 1);
  removeBlocks(project, `  ${key}@`, 4, 2);
}

export function removeWorkspacePackage(project: Project, path: string): void {
  removeBlocks(project, `  ${path}:\n`, 4, 1);
}

/** Removes entries that start with a text, with the deeper lines and the empty line after them. */
function removeBlocks(project: Project, start: string, indent: number, count: number): void {
  const text = project.read(LOCKFILE);
  const lines = text.split('\n');
  const kept: string[] = [];
  let found = 0;
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index] ?? '';
    if (!`${line}\n`.startsWith(start)) {
      kept.push(line);
      continue;
    }
    found++;
    while (lines[index + 1]?.startsWith(' '.repeat(indent))) index++;
    // Entries of `packages` are separated by empty lines, those of a list of dependencies are not.
    if (lines[index + 1] === '') {
      if (kept.at(-1) === '') index++;
    }
  }
  if (found !== count) {
    throw new Error(
      `${LOCKFILE}: expected ${JSON.stringify(start)} ${String(count)} time(s), found ${String(found)}`,
    );
  }
  project.write(LOCKFILE, kept.join('\n'));
}
