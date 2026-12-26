import { expect, type Page, test } from '@playwright/test';

const colorScheme = (page: Page) => page.getByLabel('Color scheme');
const usedScheme = (page: Page) =>
  page.evaluate(() => {
    const probe = document.createElement('i');
    probe.style.color = 'light-dark(white, black)';
    document.body.append(probe);
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color === 'rgb(255, 255, 255)' ? 'light' : 'dark';
  });

test('follows the system until the user chooses light or dark', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/login');
  await expect(colorScheme(page)).toHaveValue('');
  expect(await usedScheme(page)).toBe('dark');
  await page.emulateMedia({ colorScheme: 'light' });
  expect(await usedScheme(page)).toBe('light');

  await colorScheme(page).selectOption('Dark');
  expect(await usedScheme(page)).toBe('dark');
  await page.reload();
  await expect(colorScheme(page)).toHaveValue('dark');
  expect(await usedScheme(page)).toBe('dark');

  await colorScheme(page).selectOption('System');
  expect(await usedScheme(page)).toBe('light');
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
});

test('applies the choice without waiting for the app', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/login');
  await colorScheme(page).selectOption('Dark');
  await page.route(
    (url) => url.pathname !== '/theme/color-scheme.js',
    (route) => (route.request().resourceType() === 'script' ? route.abort() : route.continue()),
  );
  await page.reload();
  await expect(colorScheme(page)).toBeHidden();
  expect(await usedScheme(page)).toBe('dark');
});

test('shows the name from index.html and the logo', async ({ page }) => {
  const html = await (await page.request.get('/')).text();
  const name = /<title>(.+)<\/title>/.exec(html)?.[1] ?? '';
  await page.goto('/login');
  await expect(page).toHaveTitle(`Log in | ${name}`);
  await expect(page.getByRole('banner').getByRole('link', { name, exact: true })).toBeVisible();
  const logo = page.getByRole('banner').locator('img');
  await expect
    .poll(() => logo.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0);
});

// The limits of WCAG 2.2 AA: 4.5 for text (1.4.3), 3 for the edge of a field (1.4.11).
const PAIRS = [
  ['--text', '--background', 4.5],
  ['--text', '--raised', 4.5],
  ['--muted', '--background', 4.5],
  ['--accent', '--background', 4.5],
  ['--on-accent', '--accent', 4.5],
  ['--error', '--background', 4.5],
  ['--border', '--background', 3],
] as const;

for (const scheme of ['light', 'dark'] as const) {
  test(`has enough contrast in ${scheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto('/login');
    for (const [front, back, minimum] of PAIRS) {
      const contrast = await page.evaluate(
        (names) => {
          const context = document.createElement('canvas').getContext('2d');
          if (!context) throw new Error('No canvas');
          const probe = document.createElement('i');
          document.body.append(probe);
          const luminance = (name: string) => {
            probe.style.color = `var(${name})`;
            context.fillStyle = getComputedStyle(probe).color;
            context.fillRect(0, 0, 1, 1);
            const [r = 0, g = 0, b = 0] = [...context.getImageData(0, 0, 1, 1).data].map((byte) => {
              const value = byte / 255;
              return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
            });
            return 0.2126 * r + 0.7152 * g + 0.0722 * b;
          };
          const [dark = 0, light = 0] = names.map(luminance).sort((a, b) => a - b);
          probe.remove();
          return (light + 0.05) / (dark + 0.05);
        },
        [front, back],
      );
      expect(contrast, `${front} on ${back}`).toBeGreaterThanOrEqual(minimum);
    }
  });
}
