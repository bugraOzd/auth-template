import { expect, type Page, test } from '@playwright/test';
import { linkFor, login, newEmail, PASSWORD, resetPassword, signUp } from './support';

/** Presses Tab until the element has the focus, like a user without a mouse. */
async function tabTo(page: Page, name: string) {
  const isThere = () =>
    page.evaluate((expected) => {
      const element = document.activeElement;
      const label = element instanceof HTMLInputElement ? element.labels?.[0] : element;
      return label?.textContent.trim() === expected;
    }, name);
  for (let presses = 0; presses < 20; presses++) {
    await page.keyboard.press('Tab');
    if (await isThere()) return;
  }
  throw new Error(`"${name}" cannot be reached with Tab`);
}

test('registers, verifies the email and logs in, with the keyboard only', async ({ page }) => {
  const email = newEmail();
  await page.goto('/');
  await expect(page).toHaveURL('/login');
  await tabTo(page, 'Create one');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Create an account' })).toBeVisible();

  // Sending an empty form moves the focus to the first field that needs attention.
  await tabTo(page, 'Create account');
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Name')).toBeFocused();
  await expect(page.getByLabel('Name')).toHaveAccessibleDescription('Enter your name.');
  await page.keyboard.type('Test User');
  await page.keyboard.press('Tab');
  await page.keyboard.type(email);
  await page.keyboard.press('Tab');
  await page.keyboard.type(PASSWORD);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();

  await page.goto(await linkFor(email, 'verify-email'));
  await expect(page).toHaveURL('/verify-email');
  await tabTo(page, 'Verify email address');
  await page.keyboard.press('Space');
  await expect(page.getByText('Your email address is verified')).toBeVisible();

  await tabTo(page, 'Email');
  await page.keyboard.type(email);
  await page.keyboard.press('Tab');
  await page.keyboard.type('wrong password');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alert').getByText('Invalid email or password')).toBeVisible();
  await expect(page.getByLabel('Password', { exact: true })).toBeFocused();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type(PASSWORD);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Welcome, Test User' })).toBeVisible();
  // No token may be readable by scripts.
  expect(await page.evaluate(() => document.cookie)).toBe('');
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
});

test('resets the password, changes it, and refuses a used link', async ({ page }) => {
  const email = await signUp(page);
  const usedLink = await resetPassword(page, email, 'a brand new password');
  // The reset ended the session of this browser too.
  await expect(page.getByRole('button', { name: 'Log out' })).toBeHidden();
  await login(page, email, 'a brand new password');
  await expect(page.getByRole('heading', { name: 'Welcome' })).toBeVisible();

  await page.getByRole('link', { name: 'Profile', exact: true }).click();
  await page.getByLabel('Current password').fill('not my password');
  await page.getByLabel('New password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByText('The current password is wrong')).toBeVisible();
  await page.getByLabel('Current password').fill('a brand new password');
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByText('Your password was changed')).toBeVisible();
  await expect(page.getByLabel('Current password')).toHaveValue('');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Your profile' })).toBeVisible();

  await page.goto(usedLink);
  await page.getByLabel('New password').fill('one more password');
  await page.getByRole('button', { name: 'Set password' }).click();
  await expect(page.getByText('This link is invalid or has expired')).toBeVisible();
});
