import { randomUUID } from 'node:crypto';
import { expect, type Page } from '@playwright/test';

/** Matches `mailpit-test` in compose.yaml. */
export const MAILPIT_API = 'http://127.0.0.1:8026/api/v1';

/** Created by the seed, without a password. */
export const ADMIN_EMAIL = 'admin@example.com';
export const PASSWORD = 'correct horse battery';

export const newEmail = () => `user-${randomUUID()}@example.com`;

/** Waits for the newest mail to an address and returns the link in it. */
export async function linkFor(email: string, page: 'verify-email' | 'reset-password') {
  let link: string | undefined;
  await expect(async () => {
    const query = encodeURIComponent(`to:"${email}"`);
    const { messages } = (await (await fetch(`${MAILPIT_API}/search?query=${query}`)).json()) as {
      messages: { ID: string }[];
    };
    const message = await fetch(`${MAILPIT_API}/message/${messages[0]?.ID ?? 'none'}`);
    const { Text } = (await message.json()) as { Text: string };
    link = new RegExp(`http\\S+/${page}#token=[\\w-]+`).exec(Text)?.[0];
    expect(link).toBeDefined();
  }).toPass({ timeout: 10_000 });
  return link ?? '';
}

export async function register(page: Page, email: string) {
  await page.goto('/register');
  await page.getByLabel('Name').fill('Test User');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
}

export async function verify(page: Page, email: string) {
  await page.goto(await linkFor(email, 'verify-email'));
  await page.getByRole('button', { name: 'Verify email address' }).click();
  await expect(page.getByText('Your email address is verified')).toBeVisible();
}

/** Expects the login page to be open. */
export async function login(page: Page, email: string, password = PASSWORD) {
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
}

export async function signUp(page: Page): Promise<string> {
  const email = newEmail();
  await register(page, email);
  await verify(page, email);
  await login(page, email);
  await expect(page.getByRole('heading', { name: 'Welcome, Test User' })).toBeVisible();
  return email;
}

/** Returns the link that was used. */
export async function resetPassword(page: Page, email: string, password: string) {
  await page.goto('/forgot-password');
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send link' }).click();
  await expect(page.getByText('a mail is on its way')).toBeVisible();
  const link = await linkFor(email, 'reset-password');
  await page.goto(link);
  await page.getByLabel('New password').fill(password);
  await page.getByRole('button', { name: 'Set password' }).click();
  await expect(page.getByText('Your password was changed')).toBeVisible();
  return link;
}
