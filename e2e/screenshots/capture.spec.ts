import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, type Page, test } from '@playwright/test';
import {
  ADMIN_EMAIL,
  linkFor,
  login,
  MAILPIT_API,
  PASSWORD,
  resetPassword,
} from '../tests/support';

// Every person and address here is made up. The database is new for each run.
const PEOPLE = [
  ['Ada Example', 'ada@example.com'],
  ['Ben Sample', 'ben@example.com'],
  ['Chloe Placeholder', 'chloe@example.com'],
  ['Dev Testcase', 'dev@example.com'],
] as const;
const [, SUPPORT_EMAIL] = PEOPLE[1];
const DEMO_EMAIL = 'erin@example.com';

const mailsTo = (email: string) => encodeURIComponent(`to:"${email}"`);

const image = (name: string) =>
  fileURLToPath(new URL(`../../docs/images/${name}`, import.meta.url));

/** Registers through the API, so that the pictures do not have to wait for forms. */
async function addPerson(page: Page, displayName: string, email: string) {
  const headers = { 'X-Requested-With': 'screenshots' };
  const registered = await page.request.post('/api/auth/register', {
    headers,
    data: { displayName, email, password: PASSWORD },
  });
  expect(registered.status()).toBe(202);
  const token = (await linkFor(email, 'verify-email')).split('#token=')[1];
  const verified = await page.request.post('/api/auth/verify-email', { headers, data: { token } });
  expect(verified.status()).toBe(204);
}

// The addresses are the same in every run, so a link of an earlier run could be found first.
test.beforeAll(async () => {
  for (const email of [ADMIN_EMAIL, DEMO_EMAIL, ...PEOPLE.map(([, address]) => address)]) {
    await fetch(`${MAILPIT_API}/search?query=${mailsTo(email)}`, { method: 'DELETE' });
  }
});

test('demo', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 800, height: 640 });
  const frames: string[] = [];
  const show = async (seconds: number) => {
    const path = testInfo.outputPath(`${String(frames.length).padStart(2, '0')}.png`);
    await page.screenshot({ path, scale: 'css' });
    frames.push(`file '${path}'`, `duration ${String(seconds)}`);
  };

  await page.goto('/register');
  await expect(page.getByRole('heading', { name: 'Create' })).toBeVisible();
  await show(1.5);
  await page.getByLabel('Name').fill('Erin Demo');
  await show(0.7);
  await page.getByLabel('Email').fill(DEMO_EMAIL);
  await show(0.7);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await show(1);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
  await show(2);

  const link = await linkFor(DEMO_EMAIL, 'verify-email');
  await page.goto(new URL(`/view/latest.html?query=${mailsTo(DEMO_EMAIL)}`, MAILPIT_API).href);
  await expect(page.getByRole('link').first()).toBeVisible();
  await show(2);
  await page.goto(link);
  await expect(page.getByRole('button', { name: 'Verify email address' })).toBeVisible();
  await show(2);
  await page.getByRole('button', { name: 'Verify email address' }).click();
  await expect(page.getByText('Your email address is verified')).toBeVisible();
  await show(1.5);

  await login(page, DEMO_EMAIL);
  await expect(page.getByRole('heading', { name: 'Welcome, Erin Demo' })).toBeVisible();
  await show(2);
  await page.getByRole('link', { name: 'Profile', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Linked accounts' })).toBeVisible();
  await show(2.5);

  // ffmpeg ignores the duration of the last picture unless the picture is there twice.
  const list = testInfo.outputPath('frames.txt');
  writeFileSync(list, [...frames, frames.at(-2)].join('\n'));
  execFileSync(
    'ffmpeg',
    [
      ...['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list],
      ...['-vf', 'fps=10,split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=none'],
      image('demo.gif'),
    ],
    { stdio: 'inherit' },
  );
});

test('pages', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 640 });
  await page.goto('/login');
  await expect(page.getByRole('link', { name: 'Continue with GitHub' })).toBeVisible();
  await page.screenshot({ path: image('login.png'), fullPage: true });
  await page.getByLabel('Color scheme').selectOption('Dark');
  await page.screenshot({ path: image('login-dark.png'), fullPage: true });
  await page.getByLabel('Color scheme').selectOption('System');

  for (const [name, email] of PEOPLE) await addPerson(page, name, email);
  await resetPassword(page, ADMIN_EMAIL, PASSWORD);
  await login(page, ADMIN_EMAIL);

  await page.setViewportSize({ width: 1200, height: 400 });
  await page.getByRole('link', { name: 'Roles' }).click();
  await page.getByRole('button', { name: 'New role' }).click();
  const newRole = page.getByRole('dialog', { name: 'New role' });
  await newRole.getByLabel('Name').fill('support');
  await newRole.getByLabel('Description').fill('Answers questions of users');
  await newRole.getByLabel('users:read').check();
  await newRole.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('row', { name: /^support/ })).toContainText('users:read');
  await page.screenshot({ path: image('roles.png'), fullPage: true });

  await page.getByRole('link', { name: 'Users' }).click();
  await page.getByRole('button', { name: `Edit ${SUPPORT_EMAIL}` }).click();
  const editor = page.getByRole('dialog', { name: `Edit ${SUPPORT_EMAIL}` });
  await editor.getByLabel('support').check();
  await editor.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('row', { name: new RegExp(SUPPORT_EMAIL) })).toContainText('support');
  await page.screenshot({ path: image('users.png'), fullPage: true });

  await page.setViewportSize({ width: 1200, height: 540 });
  await page.getByRole('link', { name: 'Audit log' }).click();
  await expect(page.getByRole('row', { name: /added: support/ })).toBeVisible();
  await page.screenshot({ path: image('audit-log.png') });

  await page.setViewportSize({ width: 800, height: 640 });
  await page.getByRole('link', { name: 'Profile', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Linked accounts' })).toBeVisible();
  await page.screenshot({ path: image('profile.png'), fullPage: true });
});
