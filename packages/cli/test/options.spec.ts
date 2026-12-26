import { describe, expect, it } from 'vitest';
import { parseFlags, projectName, UsageError } from '../src/options.ts';
import { completeOptions } from '../src/prompts.ts';
import { DEFAULTS } from './combinations.ts';

const complete = (args: string[]) => completeOptions(parseFlags(args), null, () => undefined);

/** Answers the questions in order and fails when there are more or fewer. */
async function answer(args: string[], answers: string[]) {
  const said: string[] = [];
  const questions: string[] = [];
  const result = await completeOptions(
    parseFlags(args),
    (question) => {
      questions.push(question);
      const next = answers.shift();
      return next === undefined
        ? Promise.reject(new Error(`No answer for: ${question}`))
        : Promise.resolve(next);
    },
    (text) => said.push(text),
  );
  expect(answers).toEqual([]);
  return { ...result, said, questions };
}

describe('flags', () => {
  it('use the defaults for what is not given', async () => {
    expect(await complete([])).toEqual({ directory: 'my-app', options: DEFAULTS });
  });

  it('set every option', async () => {
    const args =
      'work/shop --web react --providers github --mail smtp --smtp-host mail.example.org --smtp-port 465 --mail-from a@example.org --no-admin-ui --admin-email b@example.org';
    expect(await complete(args.split(' '))).toEqual({
      directory: 'work/shop',
      options: {
        name: 'shop',
        web: 'react',
        providers: ['github'],
        smtp: { host: 'mail.example.org', port: 465 },
        mailFrom: 'a@example.org',
        adminUi: false,
        adminEmail: 'b@example.org',
      },
    });
    expect(parseFlags(['--no-install', '-y'])).toMatchObject({ install: false, yes: true });
  });

  it.each([
    ['--providers', 'none', []],
    ['--providers', 'GitHub, google', ['google', 'github']],
  ])('read %s %s', (flag, value, providers) => {
    expect(parseFlags([flag, value]).providers).toEqual(providers);
  });

  it.each([
    '--unknown',
    '--web vue',
    '--providers gitlab',
    '--providers google,none',
    '--mail resend',
    '--mail smtp --smtp-port 0',
    '--mail smtp --smtp-port 5e2',
    '--smtp-host mail.example.org',
    '--mail smtp --smtp-host a$b',
    '--admin-email nobody',
    'one two',
  ])('refuse %s', (args) => {
    expect(() => parseFlags(args.split(' '))).toThrow(UsageError);
  });

  it('refuse a value that would add a line to .env', () => {
    expect(() => parseFlags(['--admin-email', 'a@example.org\nCOOKIE_SECURE=false'])).toThrow(
      UsageError,
    );
    expect(() => parseFlags(['--mail', 'smtp', '--smtp-host', 'a.example\nX=1'])).toThrow(
      UsageError,
    );
  });

  it('need a host for a mail server', async () => {
    await expect(complete(['--mail', 'smtp'])).rejects.toThrow('--smtp-host');
  });
});

describe('projectName', () => {
  it('is the last part of the directory', () => {
    expect(projectName('../work/my-app-2/')).toBe('my-app-2');
  });

  it.each(['My-App', '2fast', 'my_app', 'app-', "a'b", 'a b', 'a'.repeat(41)])(
    'refuses %s',
    (directory) => {
      expect(() => projectName(directory)).toThrow(UsageError);
    },
  );
});

describe('questions', () => {
  it('accept the defaults with Enter', async () => {
    const { directory, options } = await answer([], ['', '', '', '', '', '', '', '']);
    expect({ directory, options }).toEqual({ directory: 'my-app', options: DEFAULTS });
  });

  it('are not asked for what a flag already says', async () => {
    const { options, questions } = await answer(
      [
        'shop',
        '--web',
        'react',
        '--providers',
        'none',
        '--mail',
        'mailpit',
        '--mail-from',
        'a@example.org',
      ],
      ['no', 'me@example.org'],
    );
    expect(options).toMatchObject({
      name: 'shop',
      web: 'react',
      adminUi: false,
      adminEmail: 'me@example.org',
    });
    expect(questions).toHaveLength(2);
  });

  it('come again after an answer that cannot be used', async () => {
    const { options, said } = await answer(
      ['shop', '--no-admin-ui', '--mail-from', 'a@example.org'],
      ['vue', 'React', 'maybe', 'n', 'Y', 'smtp', '', 'mail.example.org', '99999', '', ''],
    );
    expect(options).toMatchObject({
      web: 'react',
      providers: ['github'],
      smtp: { host: 'mail.example.org', port: 587 },
    });
    expect(said).toEqual([
      'Unknown web app "vue". Use angular or react',
      'Answer yes or no',
      '"" is not a host name',
      '"99999" is not a port',
    ]);
  });
});
