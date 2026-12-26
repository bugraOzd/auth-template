import { expect, test } from '@playwright/test';
import { ADMIN_EMAIL, login, PASSWORD, resetPassword, signUp } from './support';

test('an admin creates a role and gives it to a user', async ({ browser, page }) => {
  const userContext = await browser.newContext();
  const userPage = await userContext.newPage();
  const email = await signUp(userPage);
  await expect(userPage.getByRole('link', { name: 'Users' })).toBeHidden();
  await userPage.goto('/admin/users');
  await expect(userPage.getByRole('heading', { name: 'No access' })).toBeVisible();

  // The seed created the admin without a password.
  await resetPassword(page, ADMIN_EMAIL, PASSWORD);
  await login(page, ADMIN_EMAIL);
  await page.getByRole('link', { name: 'Roles' }).click();
  await page.getByRole('button', { name: 'New role' }).click();
  const newRole = page.getByRole('dialog', { name: 'New role' });
  await newRole.getByLabel('Name').fill('support');
  await newRole.getByLabel('users:read').check();
  await newRole.getByRole('button', { name: 'Save' }).click();
  await expect(newRole).toBeHidden();
  await expect(page.getByRole('row', { name: /^support/ })).toContainText('users:read');

  await page.getByRole('link', { name: 'Users' }).click();
  const row = page.getByRole('row', { name: new RegExp(email) });
  const edit = row.getByRole('button', { name: 'Edit' });
  await edit.focus();
  await page.keyboard.press('Enter');
  const editor = page.getByRole('dialog', { name: `Edit ${email}` });
  await expect(editor).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(editor).toBeHidden();
  await expect(edit).toBeFocused();
  await edit.click();
  await editor.getByLabel('support').check();
  await editor.getByRole('button', { name: 'Save' }).click();
  await expect(editor).toBeHidden();
  await expect(row).toContainText('support');

  // The user has the permission at once, and only that one.
  await userPage.goto('/');
  await userPage.getByRole('link', { name: 'Users' }).click();
  await expect(userPage.getByRole('row', { name: new RegExp(email) })).toBeVisible();
  await expect(userPage.getByRole('button', { name: /Edit/ })).toBeHidden();
  await expect(userPage.getByRole('link', { name: 'Audit log' })).toBeHidden();

  await page.getByRole('link', { name: 'Audit log' }).click();
  const change = page.getByRole('row', { name: /user_roles_changed/ }).first();
  await expect(change).toContainText('added: support');

  // The last admin cannot be deactivated.
  await page.getByRole('link', { name: 'Users' }).click();
  await page.getByRole('button', { name: `Edit ${ADMIN_EMAIL}` }).click();
  await page.getByLabel('Active').uncheck();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('This is the last admin')).toBeVisible();
  await userContext.close();
});
