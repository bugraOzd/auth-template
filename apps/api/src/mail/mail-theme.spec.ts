import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { mailTheme } from './mail-theme.js';

const ROOT = new URL('../../../../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, ROOT), 'utf8');

/** Remove this test if the mails should look different from the web app. */
describe('mailTheme', () => {
  it('has the name of the web app', () => {
    // Angular has the file in src, React does not.
    const pages = readdirSync(new URL('apps/', ROOT))
      .flatMap((app) => [`apps/${app}/index.html`, `apps/${app}/src/index.html`])
      .filter((path) => existsSync(new URL(path, ROOT)));
    expect(pages).not.toEqual([]);
    for (const page of pages) expect(read(page)).toContain(`<title>${mailTheme.name}</title>`);
  });

  it('has the colors of the web app', () => {
    const colors = [...read('theme/theme.css').matchAll(/--([\w-]+): light-dark\((.+), (.+)\);/g)];
    for (const [index, scheme] of [mailTheme.light, mailTheme.dark].entries()) {
      const expected = Object.fromEntries(
        colors
          .filter(([, name = '']) => name in scheme)
          .map(([, name = '', ...values]) => [name, values[index]] as const),
      );
      expect(scheme).toEqual(expected);
    }
  });
});
