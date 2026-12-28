import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { completeOptions } from '../src/prompts.ts';
import { DEFAULTS } from './combinations.ts';
import { HAS_TERMINAL, KEYS, press, type Step } from './terminal.ts';

const { enter, down, up, backspace, escape, ctrlC, ctrlD } = KEYS;

// CI must not skip these.
describe.skipIf(!HAS_TERMINAL && !process.env['CI'])('questions in a terminal', () => {
  let directory: string;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'cli-test-'));
  });

  afterEach(async () => {
    await rm(directory, { recursive: true });
  });

  async function answer(args: string[], steps: Step[]) {
    const { text, unanswered } = await press('ask.ts', args, directory, steps);
    expect(unanswered).toEqual([]);
    const result = /RESULT (.+)/.exec(text)?.[1];
    if (!result) throw new Error(`No result: ${text}`);
    return { text, ...(JSON.parse(result) as Awaited<ReturnType<typeof completeOptions>>) };
  }

  it('accept the defaults with Enter', async () => {
    const { directory: name, options } = await answer(
      [],
      [
        ['App name', enter],
        ['Frontend framework', enter],
        ['Login with Google? (y/n)', enter],
        ['Login with GitHub? (y/n)', enter],
        ['Where should mails go?', enter],
        ['Sender of the mails', enter],
        ['Include the pages', enter],
        ['first admin', enter],
      ],
    );
    expect({ directory: name, options }).toEqual({ directory: 'my-app', options: DEFAULTS });
  });

  it('take typed text, the arrow keys, and y or n without Enter', async () => {
    const { directory: name, options } = await answer(
      [],
      [
        ['App name', 'shop', enter],
        ['Frontend framework', down, enter],
        ['Login with Google?', 'n'],
        ['Login with GitHub?', 'Y'],
        ['Where should mails go?', down, up, down, enter],
        ['Host of the mail server', 'mail.example.org', enter],
        ['Port of the mail server', '465', enter],
        ['Sender of the mails', 'a@example.org', enter],
        ['Include the pages', 'n'],
        ['first admin', 'me@example.org', enter],
      ],
    );
    expect(name).toBe('shop');
    expect(options).toEqual({
      name: 'shop',
      web: 'react',
      providers: ['github'],
      smtp: { host: 'mail.example.org', port: 465 },
      mailFrom: 'a@example.org',
      adminUi: false,
      adminEmail: 'me@example.org',
    });
  });

  it('do not offer the admin pages without a web app', async () => {
    const { text, options } = await answer(
      'shop --providers none --mail mailpit --mail-from a@example.org'.split(' '),
      [
        ['Frontend framework', down, down, enter],
        ['first admin', enter],
      ],
    );
    expect(options).toMatchObject({ web: 'none', adminUi: false });
    expect(text).toContain('No web app');
    expect(text).not.toContain('Include the pages');
  });

  it('are not asked for what a flag already says', async () => {
    const { text, options } = await answer(
      'shop --web react --providers none --mail mailpit --mail-from a@example.org'.split(' '),
      [
        ['Include the pages', 'n'],
        ['first admin', enter],
      ],
    );
    expect(options).toMatchObject({ name: 'shop', web: 'react', providers: [], adminUi: false });
    expect(text).not.toMatch(/App name|Frontend|Login with|mails/);
  });

  it('stay until the answer can be used', async () => {
    await mkdir(join(directory, 'full'));
    await writeFile(join(directory, 'full/mine.txt'), 'mine');
    const { directory: name, options } = await answer(
      '--web react --providers none --mail smtp --mail-from a@example.org --no-admin-ui'.split(' '),
      [
        ['App name', 'My', enter],
        ['cannot be used as a project name', backspace, backspace, 'full', enter],
        ['is not empty', '-2', enter],
        ['Host of the mail server', enter],
        ['is not a host name', 'mail.example.org', enter],
        ['Port of the mail server', '99999', enter],
        ['is not a port', backspace, enter],
        ['first admin', 'nobody', enter],
        ['is not an email address', '@example.org', enter],
      ],
    );
    expect(name).toBe('full-2');
    expect(options).toMatchObject({
      smtp: { host: 'mail.example.org', port: 9999 },
      adminEmail: 'nobody@example.org',
    });
  });

  it.each([
    ['Ctrl+C', ctrlC],
    ['Ctrl+D', ctrlD],
    ['Escape', escape],
  ])('end with %s and create nothing', async (_, key) => {
    for (const steps of [
      [['App name', 'shop', key]],
      [
        ['App name', 'shop', enter],
        ['Frontend framework', key],
      ],
      [
        ['App name', 'shop', enter],
        ['Frontend framework', enter],
        ['Login with Google?', key],
      ],
    ] satisfies Step[][]) {
      const { code, text, unanswered } = await press('../src/cli.ts', [], directory, steps);
      expect(unanswered).toEqual([]);
      expect(text).toContain('Cancelled. Nothing was created.');
      expect(code).toBe(130);
      expect(await readdir(directory)).toEqual([]);
    }
  });
});

it('needs --yes without a terminal', () => {
  const { status, stderr, stdout } = spawnSync(
    process.execPath,
    [fileURLToPath(new URL('../src/cli.ts', import.meta.url))],
    { cwd: tmpdir(), encoding: 'utf8' },
  );
  expect({ status, stdout }).toEqual({ status: 1, stdout: '' });
  expect(stderr).toContain('Use --yes');
});
