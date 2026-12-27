import { mkdir, open, readdir, readFile, rmdir, unlink } from 'node:fs/promises';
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

/** Leaves nothing behind when it fails or is aborted. */
export async function writeProject(
  directory: string,
  files: Files,
  signal?: AbortSignal,
): Promise<void> {
  /** In the order in which they were made. */
  const made: { path: string; remove: (path: string) => Promise<void> }[] = [];
  const makeFolder = async (path: string): Promise<void> => {
    try {
      await mkdir(path);
      made.push({ path, remove: rmdir });
    } catch (error) {
      const { code } = error as NodeJS.ErrnoException;
      if (code === 'EEXIST') return;
      if (code !== 'ENOENT') throw error;
      await makeFolder(dirname(path));
      await makeFolder(path);
    }
  };
  try {
    for (const [path, content] of files) {
      signal?.throwIfAborted();
      const target = join(directory, path);
      await makeFolder(dirname(target));
      // .env has secrets, so other users of the machine must not read it.
      const file = await open(target, 'wx', path === '.env' ? 0o600 : 0o666);
      made.push({ path: target, remove: unlink });
      try {
        await file.writeFile(content);
      } finally {
        await file.close();
      }
    }
    signal?.throwIfAborted();
  } catch (error) {
    for (const { path, remove } of made.reverse()) {
      // A folder that has got other files in the meantime stays.
      await remove(path).catch(() => undefined);
    }
    throw error;
  }
}
