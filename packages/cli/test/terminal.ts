import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { stripVTControlCharacters } from 'node:util';

/*
 * Runs a script in a real terminal (a pseudo-terminal) and types into it, so that the tests cover
 * what a person sees. Python has a module for that. For Node.js it would take a native package.
 */
const PYTHON = `import os, pty, sys
sys.exit(os.waitstatus_to_exitcode(pty.spawn(sys.argv[1:])))`;

export const HAS_TERMINAL =
  process.platform !== 'win32' && spawnSync('python3', ['-c', 'import pty']).status === 0;

export const KEYS = {
  enter: '\r',
  down: '\x1b[B',
  up: '\x1b[A',
  backspace: '\x7f',
  escape: '\x1b',
  ctrlC: '\x03',
  ctrlD: '\x04',
};

/** What to wait for on the screen, and the keys to press then. */
export type Step = [shown: string, ...keys: string[]];

/** Every step only looks at what appeared after the one before. */
export async function press(script: string, args: string[], cwd: string, steps: Step[]) {
  const child = spawn(
    'python3',
    [
      '-c',
      PYTHON,
      'sh',
      '-c',
      'stty cols 100 rows 40 && exec "$@"',
      'sh',
      process.execPath,
      fileURLToPath(new URL(script, import.meta.url)),
      ...args,
    ],
    { cwd },
  );
  let screen = '';
  let seen = 0;
  const waiting = [...steps];
  child.stderr.on('data', (data: Buffer) => (screen += data.toString()));
  child.stdout.on('data', (data: Buffer) => {
    screen += data.toString();
    const [step] = waiting;
    const text = stripVTControlCharacters(screen);
    if (!step || !text.includes(step[0], seen)) return;
    waiting.shift();
    seen = text.length;
    const [, ...keys] = step;
    for (const key of keys) child.stdin.write(key);
  });
  const code = await new Promise<number | null>((done) => child.on('close', done));
  return { code, text: stripVTControlCharacters(screen), unanswered: waiting };
}
