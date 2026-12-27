import { defineConfig, devices } from '@playwright/test';

/** Not the ports of `pnpm dev`, so that both can run at the same time. */
const WEB_PORT = 4300;
const API_PORT = 3100;
export const WEB_ORIGIN = `http://localhost:${String(WEB_PORT)}`;

/** The folder of the web app in `apps`. Both web apps have to pass the same tests. */
export const WEB_APP = process.env['WEB_APP'] ?? 'web';

/**
 * Set to an image of the target `web-production` to test that one instead of the dev server. The
 * container has to reach the API at API_HOST, for example 172.17.0.1:3100 on Linux or
 * host.docker.internal:3100 with Docker Desktop.
 */
const image = process.env['WEB_IMAGE'];

/**
 * Runs the web app against the real API, with the containers `postgres-test` and `mailpit-test`.
 * The API must be built first.
 */
export default defineConfig({
  testDir: 'tests',
  // The rate limits of the API are on, and all tests share one IP: 10 logins per minute. A retry
  // would use them up.
  workers: 1,
  retries: 0,
  forbidOnly: Boolean(process.env['CI']),
  reporter: 'list',
  use: { ...devices['Desktop Chrome'], baseURL: WEB_ORIGIN },
  webServer: [
    {
      command: 'node start-api.mjs',
      url: `http://localhost:${String(API_PORT)}/api/health`,
      env: { PORT: String(API_PORT), WEB_ORIGIN },
      gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
    },
    {
      command: image
        ? `docker run --rm --publish 127.0.0.1:${String(WEB_PORT)}:8080 --env API_HOST --volume ./fixtures/module.mjs:/usr/share/nginx/html/module.mjs:ro ${image}`
        : `pnpm --dir ../apps/${WEB_APP} run dev --port ${String(WEB_PORT)}`,
      url: WEB_ORIGIN,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
      env: { API_PROXY_TARGET: `http://localhost:${String(API_PORT)}` },
      timeout: 120_000,
    },
  ],
});
