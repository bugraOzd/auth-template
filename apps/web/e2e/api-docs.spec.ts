import { expect, test } from '@playwright/test';

test('shows the API docs and sends requests from them', async ({ page }) => {
  // Also how the browser reports what the Content-Security-Policy blocks.
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await page.goto('/api/docs');
  const title = 'AuthTemplate API';
  await expect(page.getByRole('heading', { name: title })).toBeVisible();

  // Needs the X-Requested-With header, which the page fills in.
  const logout = page.locator('.opblock', { hasText: '/api/auth/logout' });
  await logout.locator('.opblock-summary-control').click();
  await logout.getByRole('button', { name: 'Try it out' }).click();
  const answer = page.waitForResponse('**/api/auth/logout');
  await logout.getByRole('button', { name: 'Execute' }).click();
  expect((await answer).status()).toBe(204);
  expect(errors).toEqual([]);
});
