import { expect, type Page, test } from '@playwright/test';
import { login, signUp } from './support';

/** A reload would remove this. */
const markDocument = (page: Page) =>
  page.evaluate(() => {
    document.documentElement.dataset['marked'] = 'yes';
  });
const isSameDocument = (page: Page) =>
  page.evaluate(() => document.documentElement.dataset['marked'] === 'yes');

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

  // Logging out in one tab reaches the others, and does not wait for a slow API to hide the user.
  const [start, profile, open] = others;
  await profile.goto('/profile');
  await expect(profile.getByText(email)).toBeVisible();
  await open.goto('/forgot-password');
  await open.getByLabel('Email').fill('not sent yet');
  for (const tab of others) await markDocument(tab);
  let letAnswer = () => {};
  const slow = new Promise<void>((resolve) => {
    letAnswer = resolve;
  });
  await profile.route('**/api/auth/me', async (route) => {
    await slow;
    await route.continue();
  });
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL('/login');
  await expect(start).toHaveURL('/login');
  await expect(profile.getByText(email)).toBeHidden();
  await expect(profile).toHaveURL('/profile');
  letAnswer();
  await expect(profile).toHaveURL('/login?returnUrl=%2Fprofile');
  await expect(open.getByRole('button', { name: 'Log out' })).toBeHidden();

  // Logging in does too.
  await login(page, email);
  for (const tab of others) {
    await expect(tab.getByRole('button', { name: 'Log out' })).toBeVisible();
  }
  await expect(start.getByRole('heading', welcome)).toBeVisible();

  // No tab was loaded again, so what was typed on a page for everyone is still there.
  await expect(open.getByLabel('Email')).toHaveValue('not sent yet');
  for (const tab of others) expect(await isSameDocument(tab)).toBe(true);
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

test('tries again without a reload when the API could not be reached', async ({ page }) => {
  await page.route('**/api/auth/me', (route) => route.abort());
  await page.goto('/profile');
  await expect(page.getByText('The server cannot be reached.')).toBeVisible();
  await markDocument(page);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  await page.unroute('**/api/auth/me');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page).toHaveURL('/login?returnUrl=%2Fprofile');
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
  expect(await isSameDocument(page)).toBe(true);
});

test('explains a failed social login and offers the login providers', async ({ page }) => {
  await page.goto('/login?error=oauth_cancelled');
  await expect(page.getByText('The login was cancelled.')).toBeVisible();
  await expect(page.getByText('Continue with Google')).toHaveAttribute('href', '/api/auth/google');
  await expect(page.getByText('Continue with GitHub')).toHaveAttribute('href', '/api/auth/github');
});
