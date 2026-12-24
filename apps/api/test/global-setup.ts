import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { PrismaPg } from '@prisma/adapter-pg';
import type { TestProject } from 'vitest/node';
import { PrismaClient } from '../src/generated/prisma/client.js';

/** Matches the `postgres-test` service in compose.yaml and the service in CI. */
const DEFAULT_SERVER = 'postgresql://test:test@127.0.0.1:5433/postgres';

const API_DIR = fileURLToPath(new URL('..', import.meta.url));

declare module 'vitest' {
  interface ProvidedContext {
    databaseUrl: string;
  }
}

/**
 * Creates a new database for this run, applies the migrations, and drops that database at the
 * end. Existing databases on the server are never changed.
 */
export default function setup(project: TestProject): () => Promise<void> {
  const server = process.env.TEST_DATABASE_URL ?? DEFAULT_SERVER;
  const name = `auth_template_e2e_${randomBytes(6).toString('hex')}`;
  const url = new URL(server);
  url.pathname = name;

  // `migrate deploy` creates the database when it does not exist.
  execFileSync(
    fileURLToPath(new URL('../node_modules/.bin/prisma', import.meta.url)),
    ['migrate', 'deploy'],
    {
      cwd: API_DIR,
      env: { ...process.env, DATABASE_URL: url.href },
      stdio: ['ignore', 'ignore', 'inherit'],
    },
  );
  project.provide('databaseUrl', url.href);

  return async () => {
    const admin = new PrismaClient({ adapter: new PrismaPg({ connectionString: server }) });
    await admin.$executeRawUnsafe(`DROP DATABASE "${name}" WITH (FORCE)`);
    await admin.$disconnect();
  };
}
