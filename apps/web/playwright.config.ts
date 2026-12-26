import { defineConfig, devices } from '@playwright/test';

/** Not the ports of `pnpm dev`, so that both can run at the same time. */
const WEB_PORT = 4300;
const API_PORT = 3100;
export const WEB_ORIGIN = `http://localhost:${String(WEB_PORT)}`;

/**
 * Runs the web app against the real API, with the containers `postgres-test` and `mailpit-test`.
 * The API must be built first.
 */
export default defineConfig({
  testDir: 'e2e',
  // The rate limits of the API are on, and all tests share one IP: 10 logins per minute. A retry
  // would use them up.
  workers: 1,
  retries: 0,
  forbidOnly: Boolean(process.env['CI']),
  reporter: 'list',
  use: { ...devices['Desktop Chrome'], baseURL: WEB_ORIGIN },
  webServer: [
    {
      command: 'node e2e/start-api.mjs',
      url: `http://localhost:${String(API_PORT)}/api/health`,
      env: { PORT: String(API_PORT), WEB_ORIGIN },
      gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
    },
    {
      command: `ng serve --port ${String(WEB_PORT)}`,
      url: WEB_ORIGIN,
      env: { API_PROXY_TARGET: `http://localhost:${String(API_PORT)}` },
      timeout: 120_000,
    },
  ],
});
