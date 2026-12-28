import { basename, resolve } from 'node:path';
import { parseArgs } from 'node:util';

export const PROVIDERS = ['google', 'github'] as const;
export type Provider = (typeof PROVIDERS)[number];

export const WEB_APPS = ['angular', 'react'] as const;
export type WebApp = (typeof WEB_APPS)[number];

/** `none` is for people who bring their own frontend. */
export const WEB_CHOICES = [...WEB_APPS, 'none'] as const;
export type WebChoice = (typeof WEB_CHOICES)[number];

export interface SmtpServer {
  host: string;
  port: number;
}

export interface Options {
  /** Used for the packages, the containers and, as a title, in the pages. */
  name: string;
  web: WebChoice;
  providers: readonly Provider[];
  /** Null sends all mails of the local environment to Mailpit, which only shows them. */
  smtp: SmtpServer | null;
  mailFrom: string;
  /** Always false without a web app. */
  adminUi: boolean;
  adminEmail: string | null;
}

/** What the command line says. Undefined where it says nothing. */
export interface Flags {
  directory?: string | undefined;
  web?: WebChoice | undefined;
  providers?: Provider[] | undefined;
  mail?: 'mailpit' | 'smtp' | undefined;
  smtpHost?: string | undefined;
  smtpPort?: number | undefined;
  mailFrom?: string | undefined;
  adminUi?: boolean | undefined;
  adminEmail?: string | undefined;
  install: boolean;
  yes: boolean;
  help: boolean;
  version: boolean;
}

export const HELP = `Creates a project with a NestJS API and an Angular or React app that have registration,
login, email verification, password reset, social login and roles. Or only the API, for your
own frontend.

Usage: create-auth-starter [directory] [options]

  --web <framework>      angular, react, or none for only the API
  --providers <list>     Login providers: google, github, both separated by a comma, or none
  --mail <kind>          mailpit (shows mails on your machine, sends none) or smtp
  --smtp-host <host>     Mail server, for --mail smtp
  --smtp-port <port>     Its port, 587 by default
  --mail-from <address>  Sender of the mails
  --admin-ui             Include the pages for users, roles and the audit log
  --no-admin-ui          Leave them out. The API keeps the routes
  --admin-email <email>  Account that becomes the first admin
  --no-install           Do not install the packages
  -y, --yes              Do not ask, use the defaults for everything that is not given
  -h, --help             Show this text
  -v, --version          Show the version

It never asks for passwords or client secrets. You add them to .env yourself.`;

/** For mistakes of the user. Shown without a stack. */
export class UsageError extends Error {}

export function parseFlags(args: string[]): Flags {
  const { values, positionals } = parse(args);
  if (positionals.length > 1) {
    throw new UsageError(`Expected one directory, got ${String(positionals.length)}`);
  }
  const flags: Flags = {
    directory: positionals[0],
    web: map(values.web, parseWebApp),
    providers: map(values.providers, parseProviders),
    mail: map(values.mail, parseMail),
    smtpHost: map(values['smtp-host'], parseHost),
    smtpPort: map(values['smtp-port'], parsePort),
    mailFrom: map(values['mail-from'], parseEmail),
    adminUi: values['admin-ui'],
    adminEmail: map(values['admin-email'], parseEmail),
    install: values.install ?? true,
    yes: values.yes ?? false,
    help: values.help ?? false,
    version: values.version ?? false,
  };
  if (flags.mail !== 'smtp' && (flags.smtpHost ?? flags.smtpPort) !== undefined) {
    throw new UsageError('--smtp-host and --smtp-port need --mail smtp');
  }
  return flags;
}

function parse(args: string[]) {
  try {
    return parseArgs({
      args,
      allowPositionals: true,
      allowNegative: true,
      options: {
        web: { type: 'string' },
        providers: { type: 'string' },
        mail: { type: 'string' },
        'smtp-host': { type: 'string' },
        'smtp-port': { type: 'string' },
        'mail-from': { type: 'string' },
        'admin-ui': { type: 'boolean' },
        'admin-email': { type: 'string' },
        install: { type: 'boolean' },
        yes: { type: 'boolean', short: 'y' },
        help: { type: 'boolean', short: 'h' },
        version: { type: 'boolean', short: 'v' },
      },
    });
  } catch (error) {
    throw new UsageError(error instanceof Error ? error.message : String(error));
  }
}

const map = <T>(value: string | undefined, parser: (value: string) => T): T | undefined =>
  value === undefined ? undefined : parser(value);

export function parseWebApp(value: string): WebChoice {
  const web = WEB_CHOICES.find((name) => name === value.trim().toLowerCase());
  if (web) return web;
  throw new UsageError(`Unknown web app "${value}". Use angular, react or none`);
}

export function parseProviders(value: string): Provider[] {
  const names = value.split(',').map((name) => name.trim().toLowerCase());
  if (names.length === 1 && names[0] === 'none') return [];
  const unknown = names.filter((name) => !PROVIDERS.some((provider) => provider === name));
  if (unknown.length > 0) {
    throw new UsageError(
      `Unknown login provider "${unknown.join(', ')}". Use google, github or none`,
    );
  }
  return PROVIDERS.filter((provider) => names.includes(provider));
}

export function parseMail(value: string): 'mailpit' | 'smtp' {
  if (value === 'mailpit' || value === 'smtp') return value;
  throw new UsageError(`Unknown mail provider "${value}". Use mailpit or smtp`);
}

// The next values end up in .env, so they must not contain spaces, quotes, `#`, `$` or line breaks.

export function parseHost(value: string): string {
  if (/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/i.test(value)) return value;
  throw new UsageError(`"${value}" is not a host name`);
}

export function parsePort(value: string): number {
  const port = Number(value);
  if (/^\d+$/.test(value) && port >= 1 && port <= 65535) return port;
  throw new UsageError(`"${value}" is not a port`);
}

export function parseEmail(value: string): string {
  if (/^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(value)) return value;
  throw new UsageError(`"${value}" is not an email address`);
}

/** The last part of the directory. It has to work as a package scope and as a Compose project. */
export function projectName(directory: string): string {
  const name = basename(resolve(directory));
  if (/^[a-z]([a-z0-9-]{0,38}[a-z0-9])?$/.test(name)) return name;
  throw new UsageError(
    `"${name}" cannot be used as a project name. Use at most 40 lowercase letters, digits and hyphens, and start with a letter`,
  );
}
