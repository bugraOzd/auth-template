import {
  type Flags,
  type Options,
  parseEmail,
  parseHost,
  parseMail,
  parsePort,
  parseWebApp,
  projectName,
  type Provider,
  PROVIDERS,
  type SmtpServer,
  UsageError,
} from './options.ts';

/** Shows a question and returns the line that was typed. */
export type Ask = (question: string) => Promise<string>;

const DEFAULT_DIRECTORY = 'my-app';
const DEFAULT_MAIL_FROM = 'no-reply@example.com';
const DEFAULT_SMTP_PORT = 587;

const LABELS: Record<Provider, string> = { google: 'Google', github: 'GitHub' };

/** Takes what the flags say, and asks for the rest. Without `ask`, uses the defaults. */
export async function completeOptions(
  flags: Flags,
  ask: Ask | null,
  say: (text: string) => void,
): Promise<{ directory: string; options: Options }> {
  /** Asks again until the answer is valid. */
  const question = async <T>(text: string, fallback: string, parse: (value: string) => T) => {
    if (!ask) return parse(fallback);
    for (;;) {
      const answer = (await ask(fallback ? `${text} (${fallback}) ` : `${text} `)).trim();
      try {
        return parse(answer || fallback);
      } catch (error) {
        if (!(error instanceof UsageError)) throw error;
        say(error.message);
      }
    }
  };
  const confirm = (text: string) => question(text, 'yes', parseYesNo);

  const directory =
    flags.directory ??
    (await question('Directory of the new project?', DEFAULT_DIRECTORY, (value) => {
      projectName(value);
      return value;
    }));
  const name = projectName(directory);

  const web =
    flags.web ?? (await question('Web app: "angular" or "react"?', 'angular', parseWebApp));

  let providers = flags.providers;
  if (!providers) {
    providers = [];
    for (const provider of PROVIDERS) {
      if (await confirm(`Login with ${LABELS[provider]}?`)) providers.push(provider);
    }
  }

  const mail =
    flags.mail ??
    (await question(
      'Mails: "mailpit" shows them on your machine and sends none, "smtp" uses a mail server.',
      'mailpit',
      parseMail,
    ));
  let smtp: SmtpServer | null = null;
  if (mail === 'smtp') {
    if (!flags.smtpHost && !ask) throw new UsageError('--mail smtp needs --smtp-host');
    smtp = {
      host: flags.smtpHost ?? (await question('Host of the mail server?', '', parseHost)),
      port:
        flags.smtpPort ??
        (await question('Port of the mail server?', String(DEFAULT_SMTP_PORT), parsePort)),
    };
  }
  const mailFrom =
    flags.mailFrom ?? (await question('Sender of the mails?', DEFAULT_MAIL_FROM, parseEmail));

  const adminUi =
    flags.adminUi ?? (await confirm('Include the pages for users, roles and the audit log?'));
  const adminEmail =
    flags.adminEmail ??
    (await question(
      'Email address of the first admin? Leave empty to set it later.',
      '',
      (value) => (value ? parseEmail(value) : null),
    ));

  return { directory, options: { name, web, providers, smtp, mailFrom, adminUi, adminEmail } };
}

function parseYesNo(value: string): boolean {
  if (/^y(es)?$/i.test(value)) return true;
  if (/^no?$/i.test(value)) return false;
  throw new UsageError('Answer yes or no');
}
