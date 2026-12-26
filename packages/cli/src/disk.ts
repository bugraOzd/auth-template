import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, sep } from 'node:path';
import { UsageError } from './options.ts';
import type { Files } from './project.ts';

/** npm leaves files called .gitignore out of a package, so they have another name in there. */
export const PACKED_GITIGNORE = '_gitignore';

export async function readTemplate(directory: string): Promise<Files> {
  const entries = await readdir(directory, { recursive: true, withFileTypes: true });
  const files: Files = new Map();
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name);
    const name = path.slice(directory.length).split(sep).filter(Boolean).join('/');
    files.set(name.replace(PACKED_GITIGNORE, '.gitignore'), await readFile(path));
  }
  return files;
}

/** Refuses a directory with anything in it, so that nothing is ever overwritten. */
export async function requireEmpty(directory: string): Promise<void> {
  let entries: string[];
  try {
    entries = await readdir(directory);
  } catch (error) {
    const { code } = error as NodeJS.ErrnoException;
    if (code === 'ENOENT') return;
    if (code === 'ENOTDIR') throw new UsageError(`${directory} is a file`);
    throw error;
  }
  // A new repository is fine.
  if (entries.some((entry) => entry !== '.git')) {
    throw new UsageError(`${directory} is not empty`);
  }
}

export async function writeProject(directory: string, files: Files): Promise<void> {
  for (const [path, content] of files) {
    const target = join(directory, path);
    await mkdir(dirname(target), { recursive: true });
    // .env has secrets, so other users of the machine must not read it.
    await writeFile(target, content, { flag: 'wx', mode: path === '.env' ? 0o600 : 0o666 });
  }
}
