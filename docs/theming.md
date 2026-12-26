# Change the look

The name, logo, colors and fonts of the web app are each set in one place:

| What                      | Where                                  |
| ------------------------- | -------------------------------------- |
| Name                      | `<title>` in `apps/web/src/index.html` |
| Logo and browser tab icon | `apps/web/src/theme/logo.svg`          |
| Colors and fonts          | `apps/web/src/theme/theme.css`         |

`apps/web/src/styles.css` has the layout. It takes its colors and fonts from `theme.css`.

## Name

The header, the page titles and the browser tab show the `<title>` of `index.html`. The API docs have a title of their own, in `apps/api/src/docs/api-docs.ts`. The mails have the name in `apps/api/src/mail/mail-theme.ts`.

## Logo

Replace `logo.svg`. The same file is used in light and dark mode, so it has to be visible on both backgrounds. For another format, also change the file name in `index.html`, `apps/web/src/app/app.ts` and the `assets` in `apps/web/angular.json`.

## Colors

Each color has a value for light and one for dark mode:

```css
--accent: light-dark(#0b57b7, #8ab8ff);
```

`pnpm test:browser` fails if text, links, buttons or the edges of fields have less contrast than WCAG 2.2 AA asks for, in either mode.

## Fonts

The default is the font of the device. To use your own, put the file next to `theme.css` and add this there:

```css
@font-face {
  font-family: 'My Font';
  src: url('./my-font.woff2') format('woff2');
  font-weight: 100 900;
  font-display: swap;
}
```

Then set `--font: 'My Font', system-ui, sans-serif;`. Headings and the name in the header use `--font-heading`, which is the same font unless you change it. The Content-Security-Policy of the production image only allows fonts from your own site, so a link to a font service does not work there.

## Light and dark mode

The app follows the device. Users can choose light or dark in the footer. The browser remembers this in its local storage, under `color-scheme`. `theme/color-scheme.js` applies the choice before the page is drawn, so that it does not appear in the wrong colors first.

To offer only one mode, set `color-scheme: light;` or `color-scheme: dark;` in the first rule of `theme.css`. Then remove the two rules for `data-color-scheme`, the `<footer>` in `app.ts` with its import, `color-scheme-setting.ts`, `color-scheme.js` with its lines in `index.html` and `angular.json`, and the tests for the choice in `e2e/theme.spec.ts`.

## Mails

The mails have the same name, colors and logo, in files of their own. See [Change the mails](mails.md).

## With another framework

Nothing in `theme/` depends on Angular. Another web app can use the folder as it is, if it loads `theme.css` and `color-scheme.js` and uses the same variables.
