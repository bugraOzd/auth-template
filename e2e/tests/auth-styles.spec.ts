import { existsSync, readFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';
import { WEB_APP } from '../playwright.config';

const CSS = new URL(`../../apps/${WEB_APP}/src/auth/auth.css`, import.meta.url);

/** One of everything that the pages for accounts use, and the classes in auth.css. */
const elements = (css: string) => {
  const classes = new Set([...css.matchAll(/\.([a-z]+)\b/g)].map(([, name = '']) => name));
  classes.delete('auth');
  return `
    <h1>Title</h1><h2>Part</h2><p>Text <a href="/">link</a></p>
    <form><label for="x">Label</label><input id="x" aria-invalid="true"><input type="checkbox">
      <button type="submit">Send</button><button aria-pressed="true" aria-disabled="true">B</button>
      <fieldset><legend>Legend</legend></fieldset></form>
    <dl><dt>Term</dt><dd>Text</dd></dl><ul><li>Item</li></ul>
    <table><thead><tr><th>A</th></tr></thead><tbody><tr><th>B</th><td>C</td></tr></tbody></table>
    <dialog open><h2>Dialog</h2></dialog>
    ${[...classes].map((name) => `<div class="${name}"><a>x</a><button class="${name}">x</button></div>`).join('')}`;
};

/** Every computed style of every element in a part of the page. */
const stylesOf = (page: Page, selector: string) =>
  page.evaluate(
    (root) =>
      [...document.querySelectorAll(`${root}, ${root} *`)].map((element) =>
        ['', '::before', '::after', '::backdrop'].map((pseudo) =>
          [...getComputedStyle(element, pseudo)]
            .map((name) => `${name}: ${getComputedStyle(element, pseudo).getPropertyValue(name)}`)
            .join('; '),
        ),
      ),
    selector,
  );

test('the auth pages keep their spacing in an app that removes the space of the browser', async ({
  page,
}) => {
  test.skip(!existsSync(CSS), 'The Angular app has one stylesheet for everything.');
  const spacing = () =>
    page.evaluate(() =>
      // Only what the pages use: no list without a class, and no checkbox outside of a label.
      [...document.querySelectorAll('.auth *:not(ul:not([class]), form > [type=checkbox])')].map(
        (element) => {
          const { margin, padding } = getComputedStyle(element);
          return `${element.tagName}.${element.className}: ${margin}, ${padding}`;
        },
      ),
    );
  const css = readFileSync(CSS, 'utf8');
  await page.setContent(`<!doctype html><div class="auth">${elements(css)}</div>`);
  await page.addStyleTag({ content: css });
  const before = await spacing();
  expect(before.length).toBeGreaterThan(40);
  await page.addStyleTag({
    content: '*, ::before, ::after { margin: 0; padding: 0; } p { margin: 0; }',
  });
  expect(await spacing()).toEqual(before);
});

test('the styles of the auth pages change nothing outside them', async ({ page }) => {
  test.skip(!existsSync(CSS), 'The Angular app has one stylesheet for everything.');
  const css = readFileSync(CSS, 'utf8');
  const html = elements(css);
  // Fixed places, so that a change of size in one part does not move the other.
  await page.setContent(`
    <div id="outside" style="position: absolute; top: 0; left: 0; width: 400px">${html}</div>
    <div id="inside" class="auth" style="position: absolute; top: 0; left: 500px">${html}</div>`);
  const outside = await stylesOf(page, '#outside');
  const inside = await stylesOf(page, '#inside');
  expect(outside.length).toBeGreaterThan(40);

  await page.addStyleTag({ content: css });
  expect(await stylesOf(page, '#outside')).toEqual(outside);
  // The styles were loaded.
  expect(await stylesOf(page, '#inside')).not.toEqual(inside);

  // Also for elements that are not in the list above.
  const rules = await page.evaluate(() =>
    [...document.styleSheets].flatMap((sheet) =>
      [...sheet.cssRules].map((rule) =>
        rule instanceof CSSStyleRule ? rule.selectorText : rule.cssText,
      ),
    ),
  );
  expect(rules).toEqual(['.auth']);
});
