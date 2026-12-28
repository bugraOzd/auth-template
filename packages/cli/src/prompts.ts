import {
  type CANCEL_SYMBOL,
  confirm,
  isCancel,
  select,
  text,
  updateSettings,
} from '@clack/prompts';
import { resolve } from 'node:path';
import { requireEmpty } from './disk.ts';
import {
  type Flags,
  type Options,
  parseEmail,
  parseHost,
  parsePort,
  projectName,
  type Provider,
  PROVIDERS,
  type SmtpServer,
  UsageError,
} from './options.ts';

/** Ctrl+C, Ctrl+D or Escape at a question. */
export class Cancelled extends Error {}

const DEFAULT_DIRECTORY = 'my-app';
const DEFAULT_MAIL_FROM = 'no-reply@example.com';
const DEFAULT_SMTP_PORT = 587;

const LABELS: Record<Provider, string> = { google: 'Google', github: 'GitHub' };

// Ctrl+D. Without this, it closes the input and the question waits forever.
updateSettings({ aliases: { '\x04': 'cancel' } });

/** Takes what the flags say, and asks for the rest or, with `--yes`, uses the defaults. */
export async function completeOptions(
  flags: Flags,
): Promise<{ directory: string; options: Options }> {
  const ask = !flags.yes;

  /** `parse` throws a UsageError for an answer that cannot be used. */
  const enter = async <T>(
    message: string,
    fallback: string,
    parse: (value: string) => T | Promise<T>,
    placeholder = fallback,
  ): Promise<T> => {
    if (!ask) return parse(fallback);
    const valueOf = (answer = '') => answer.trim() || fallback;
    const answer = await text({
      message,
      placeholder,
      defaultValue: fallback,
      validate: async (value) => {
        try {
          await parse(valueOf(value));
          return undefined;
        } catch (error) {
          // Also for a folder that cannot be read. Another answer may work.
          return error instanceof Error ? error : String(error);
        }
      },
    });
    return parse(valueOf(answered(answer)));
  };
  const yes = async (message: string) =>
    !ask || answered(await confirm({ message: `${message} (y/n)` }));

  const directory =
    flags.directory ??
    (await enter('App name', DEFAULT_DIRECTORY, async (value) => {
      projectName(value);
      if (ask) await requireEmpty(resolve(value));
      return value;
    }));
  const name = projectName(directory);

  const web =
    flags.web ??
    (ask
      ? answered(
          await select({
            message: 'Frontend framework',
            options: [
              { value: 'angular', label: 'Angular' },
              { value: 'react', label: 'React' },
              { value: 'none', label: 'No web app', hint: 'only the API, for your own frontend' },
            ],
          }),
        )
      : 'angular');
  if (web === 'none' && flags.adminUi) {
    throw new UsageError('--admin-ui needs a web app. Without one, there are only the API routes');
  }

  let providers = flags.providers;
  if (!providers) {
    providers = [];
    for (const provider of PROVIDERS) {
      if (await yes(`Login with ${LABELS[provider]}?`)) providers.push(provider);
    }
  }

  const mail =
    flags.mail ??
    (ask
      ? answered(
          await select({
            message: 'Where should mails go?',
            options: [
              {
                value: 'mailpit',
                label: 'Mailpit',
                hint: 'shows them on your machine, sends none',
              },
              { value: 'smtp', label: 'Mail server', hint: 'sends them over SMTP' },
            ],
          }),
        )
      : 'mailpit');
  let smtp: SmtpServer | null = null;
  if (mail === 'smtp') {
    if (!flags.smtpHost && !ask) throw new UsageError('--mail smtp needs --smtp-host');
    smtp = {
      host: flags.smtpHost ?? (await enter('Host of the mail server', '', parseHost)),
      port:
        flags.smtpPort ??
        (await enter('Port of the mail server', String(DEFAULT_SMTP_PORT), parsePort)),
    };
  }
  const mailFrom =
    flags.mailFrom ?? (await enter('Sender of the mails', DEFAULT_MAIL_FROM, parseEmail));

  const adminUi =
    web !== 'none' &&
    (flags.adminUi ?? (await yes('Include the pages for users, roles and the audit log?')));
  const adminEmail =
    flags.adminEmail ??
    (await enter(
      'Email address of the first admin',
      '',
      (value) => (value ? parseEmail(value) : null),
      'Leave empty to set it later',
    ));

  return { directory, options: { name, web, providers, smtp, mailFrom, adminUi, adminEmail } };
}

function answered<T>(answer: T | typeof CANCEL_SYMBOL): T {
  if (isCancel(answer)) throw new Cancelled();
  return answer;
}
