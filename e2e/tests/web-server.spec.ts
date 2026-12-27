import { expect, test } from '@playwright/test';

test.skip(!process.env['WEB_IMAGE'], 'Only the production image has this web server.');

test('the policy blocks nothing that the pages need', async ({ page }) => {
  const problems: string[] = [];
  // The browser reports each thing that it blocks.
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) problems.push(message.text());
  });
  for (const path of ['/login', '/register', '/forgot-password', '/verify-email', '/unknown']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  }
  expect(problems).toEqual([]);

  // Proves that the list above would not have stayed empty.
  await page.evaluate(() => {
    const script = document.createElement('script');
    script.textContent = 'document.title = "This must not run"';
    document.head.append(script);
  });
  await expect.poll(() => problems.length).toBe(1);
  await expect(page).not.toHaveTitle('This must not run');
});

test('only the Angular app may use inline styles', async ({ page }) => {
  const policy = (await page.goto('/login'))?.headers()['content-security-policy'];
  const isAngular = (await page.locator('app-root').count()) > 0;
  expect(policy).toContain(
    isAngular ? "; style-src 'self' 'unsafe-inline';" : "; style-src 'self';",
  );
});

test('scripts that end in .mjs run', async ({ page }) => {
  await page.goto('/login');
  const loaded = await page.evaluate(async () => {
    const path = '/module.mjs';
    return ((await import(path)) as { loaded: boolean }).loaded;
  });
  expect(loaded).toBe(true);
});
