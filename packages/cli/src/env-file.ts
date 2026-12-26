import { randomBytes } from 'node:crypto';
import type { Options } from './options.ts';

/** Fills in .env.example. Secrets are random, so no two projects share one. */
export function createEnv(example: string, { mailFrom, adminEmail }: Options): string {
  let env = example;
  const set = (key: string, value: string) => {
    env = setVariable(env, key, value);
  };

  const databasePassword = randomBytes(24).toString('hex');
  const databaseUrl = new URL(getVariable(env, 'DATABASE_URL'));
  databaseUrl.password = databasePassword;
  set('POSTGRES_PASSWORD', databasePassword);
  set('DATABASE_URL', databaseUrl.href);
  set('JWT_ACCESS_SECRET', randomBytes(32).toString('hex'));
  set('MAIL_FROM', mailFrom);
  if (adminEmail) set('SEED_ADMIN_EMAIL', adminEmail);
  return env;
}

const line = (key: string) => new RegExp(`^${key}=(.*)$`, 'm');

function getVariable(env: string, key: string): string {
  const value = line(key).exec(env)?.[1];
  if (!value) throw new Error(`${key} is not in .env.example`);
  return value;
}

function setVariable(env: string, key: string, value: string): string {
  if (!line(key).test(env)) throw new Error(`${key} is not in .env.example`);
  return env.replace(line(key), () => `${key}=${value}`);
}
