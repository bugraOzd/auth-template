import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Not the tests of the template, which the build copies to dist.
  test: { include: ['test/**/*.spec.ts'] },
});
