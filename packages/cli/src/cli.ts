#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { relative, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { readTemplate, requireEmpty, writeProject } from './disk.ts';
import { generate } from './generate.ts';
import { type Flags, HELP, type Options, parseFlags, projectName, UsageError } from './options.ts';
import { completeOptions } from './prompts.ts';

const say = (text: string) => {
  console.log(text);
};

class Cancelled extends Error {}

async function main(args: string[]): Promise<void> {
  const flags = parseFlags(args);
  if (flags.help) {
    say(HELP);
    return;
  }
  if (flags.version) {
    const manifest = await readFile(new URL('../package.json', import.meta.url), 'utf8');
    say((JSON.parse(manifest) as { version: string }).version);
    return;
  }

  // Before the questions, so that nobody answers them for nothing.
  if (flags.directory !== undefined) {
    projectName(flags.directory);
    await requireEmpty(resolve(flags.directory));
  }
  const { directory, options } = await collectOptions(flags);
  const target = resolve(directory);
  await requireEmpty(target);

  const template = await readTemplate(fileURLToPath(new URL('template/', import.meta.url)));
  await writeProject(target, generate(template, options));
  say(`\nCreated ${options.name} in ${target}`);

  const pnpm = pnpmOf(template);
  if (flags.install) {
    say(`Installing packages with ${pnpm} …\n`);
    if (!(await install(pnpm, target))) {
      throw new UsageError(
        `The project is there, but its packages could not be installed. Try again in ${target} with: npx ${pnpm} install`,
      );
    }
  }
  say(nextSteps(directory, options, flags.install ? null : pnpm));
}

async function collectOptions(flags: Flags) {
  if (flags.yes) return completeOptions(flags, null, say);
  if (!process.stdin.isTTY) {
    throw new UsageError('There is no terminal to ask questions in. Use --yes, see --help');
  }
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  const closed = new AbortController();
  terminal.on('close', () => {
    closed.abort();
  });
  try {
    return await completeOptions(
      flags,
      (question) => terminal.question(question, { signal: closed.signal }),
      say,
    );
  } catch (error) {
    // Ctrl+C or Ctrl+D
    if (closed.signal.aborted) throw new Cancelled();
    throw error;
  } finally {
    terminal.close();
  }
}

/** The version that package.json of the template pins, for example `pnpm@1.2.3`. */
function pnpmOf(template: Map<string, Buffer>): string {
  const manifest = JSON.parse(String(template.get('package.json'))) as { packageManager: string };
  return manifest.packageManager;
}

/** Through npx, which comes with Node.js, so that it works without pnpm and with an older one. */
function install(pnpm: string, cwd: string): Promise<boolean> {
  // Set by `npx --package`, which may have started this. The npx below would obey them, too.
  const env = { ...process.env };
  delete env.npm_config_package;
  delete env.npm_config_call;
  return new Promise((done) => {
    const command = `npx --yes ${pnpm} install`;
    // The command has no input of the user in it. Windows needs a shell to find npx.
    const child = spawn(command, { cwd, env, stdio: 'inherit', shell: true });
    child.on('error', () => {
      done(false);
    });
    child.on('exit', (code) => {
      done(code === 0);
    });
  });
}

function nextSteps(directory: string, options: Options, pnpm: string | null): string {
  const path = relative(process.cwd(), resolve(directory));
  const settings = [
    ...options.providers.map((name) => `${name.toUpperCase()}_CLIENT_ID and _SECRET`),
    ...(options.smtp ? ['SMTP_USER and SMTP_PASS, if your mail server needs them'] : []),
  ];
  const commands = [
    ...(path ? [`cd ${path}`] : []),
    ...(pnpm ? [`npx ${pnpm} install`] : []),
    'docker compose up --wait',
  ];
  return [
    '\nNext:\n',
    ...commands.map((command) => `  ${command}`),
    '\nThen open http://localhost:4200.',
    ...(settings.length > 0
      ? ['\nStill empty in .env:', ...settings.map((setting) => `  ${setting}`)]
      : []),
    '\n.env contains secrets. Git ignores it, so keep it that way.',
  ].join('\n');
}

try {
  await main(process.argv.slice(2));
} catch (error) {
  if (error instanceof Cancelled) {
    console.error('\nCancelled. Nothing was created.');
    process.exitCode = 130;
  } else {
    console.error(error instanceof UsageError ? error.message : error);
    process.exitCode = 1;
  }
}
