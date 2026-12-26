import { defineConfig } from '@playwright/test';
import tests from './playwright.config';

/** Creates the pictures in docs/images. Needs the same containers and build as the browser tests. */
export default defineConfig(tests, {
  testDir: 'screenshots',
  timeout: 120_000,
  use: { deviceScaleFactor: 2, colorScheme: 'light', timezoneId: 'UTC' },
});
