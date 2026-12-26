import { expect, test } from '@playwright/test';
import { login, signUp } from './support';

test('keeps the session across tabs and ends it everywhere', async ({ context, page }) => {
  const email = await signUp(page);
  const welcome = { name: 'Welcome, Test User' };

  // Without an access token, the first request gets a 401 and has to refresh.
  await context.clearCookies({ name: 'access_token' });
  await page.reload();
  await expect(page.getByRole('heading', welcome)).toBeVisible();

  // Tabs that refresh at the same time must not look like a stolen token.
  const others = await Promise.all([context.newPage(), context.newPage(), context.newPage()]);
  await context.clearCookies({ name: 'access_token' });
  let refreshes = 0;
  context.on('request', (request) => {
    if (request.url().endsWith('/api/auth/refresh')) refreshes++;
  });
  await Promise.all(others.map((tab) => tab.goto('/')));
  for (const tab of others) await expect(tab.getByRole('heading', welcome)).toBeVisible();
  expect(refreshes).toBe(1);

  // Logging out in one tab reaches the others.
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL('/login');
  for (const tab of others) await expect(tab).toHaveURL('/login');

  // Logging in does too.
  await login(page, email);
  for (const tab of others) await expect(tab.getByRole('heading', welcome)).toBeVisible();
  for (const tab of others) await tab.close();

  // A session that ended on its own leads to the login page and back.
  await page.getByRole('link', { name: 'Profile', exact: true }).click();
  await context.clearCookies();
  await page.getByLabel('Current password').fill('does not matter');
  await page.getByLabel('New password').fill('does not matter');
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByText('Your session has ended')).toBeVisible();
  await login(page, email);
  await expect(page).toHaveURL('/profile');
});

test('offers the login providers and explains a failed social login', async ({ page }) => {
  await page.goto('/login?error=oauth_cancelled');
  await expect(page.getByText('The login was cancelled.')).toBeVisible();
  const google = page.getByRole('link', { name: 'Continue with Google' });
  await expect(google).toHaveAttribute('href', '/api/auth/google');
  await expect(page.getByRole('link', { name: 'Continue with GitHub' })).toBeVisible();
});
