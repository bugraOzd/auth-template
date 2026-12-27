import { mkdtemp, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PACKED_GITIGNORE, readTemplate, requireEmpty, writeProject } from '../src/disk.ts';

describe('files', () => {
  let directory: string;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'cli-test-'));
  });

  afterEach(async () => {
    await rm(directory, { recursive: true });
  });

  it('are read with the names they have in a project', async () => {
    await mkdir(join(directory, 'apps/api'), { recursive: true });
    await writeFile(join(directory, PACKED_GITIGNORE), '.env\n');
    await writeFile(join(directory, 'apps/api/main.ts'), 'code');
    const files = await readTemplate(directory);
    expect([...files.keys()].sort()).toEqual(['.gitignore', 'apps/api/main.ts']);
  });

  it.skipIf(process.platform === 'win32')(
    'with secrets can only be read by their owner',
    async () => {
      const target = join(directory, 'app');
      await writeProject(target, new Map([['.env', Buffer.from('A=1')]]));
      expect((await stat(join(target, '.env'))).mode & 0o777).toBe(0o600);
    },
  );

  it('are never written over others', async () => {
    await expect(requireEmpty(join(directory, 'new'))).resolves.toBeUndefined();
    await expect(requireEmpty(directory)).resolves.toBeUndefined();
    await mkdir(join(directory, '.git'));
    await expect(requireEmpty(directory)).resolves.toBeUndefined();
    await writeFile(join(directory, 'mine.txt'), 'mine');
    await expect(requireEmpty(directory)).rejects.toThrow('is not empty');
    await expect(requireEmpty(join(directory, 'mine.txt'))).rejects.toThrow('is a file');
    const files = new Map([['mine.txt', Buffer.from('new')]]);
    await expect(writeProject(directory, files)).rejects.toThrow('EEXIST');
    expect(await readFile(join(directory, 'mine.txt'), 'utf8')).toBe('mine');
  });

  it('do not stay when writing them fails or is cancelled', async () => {
    const files = new Map([
      ['package.json', Buffer.from('{}')],
      ['apps/api/main.ts', Buffer.from('code')],
      ['mine/note.txt', Buffer.from('new')],
      ['mine.txt', Buffer.from('new')],
    ]);
    await mkdir(join(directory, 'mine'));
    await writeFile(join(directory, 'mine.txt'), 'mine');
    await expect(writeProject(directory, files)).rejects.toThrow('EEXIST');
    expect((await readdir(directory)).sort()).toEqual(['mine', 'mine.txt']);

    let checks = 0;
    const signal = {
      throwIfAborted() {
        if (++checks === 3) throw new Error('cancelled');
      },
    } as AbortSignal;
    const target = join(directory, 'work/new');
    await expect(writeProject(target, files, signal)).rejects.toThrow('cancelled');
    expect((await readdir(directory)).sort()).toEqual(['mine', 'mine.txt']);
  });
});
