# Change the look

The name, logo, colors and fonts of the web app are each set in one place:

| What                      | Where                                        |
| ------------------------- | -------------------------------------------- |
| Name                      | `<title>` in the `index.html` of the web app |
| Logo and browser tab icon | `theme/logo.svg`                             |
| Colors and fonts          | `theme/theme.css`                            |

The other stylesheets have the layout. They take their colors and fonts from `theme.css`.

### Angular

`index.html` and the stylesheet `styles.css` are in `apps/web/src`.

### React

`index.html` is in `apps/web-react`. `src/app.css` has the styles of the header, the footer and your own pages, `src/auth/auth.css` those of the pages for accounts.

## Name

The header, the page titles and the browser tab show the `<title>` of `index.html`. The API docs have a title of their own, in `apps/api/src/docs/api-docs.ts`. The mails have the name in `apps/api/src/mail/mail-theme.ts`.

## Logo

Replace `logo.svg`. The same file is used in light and dark mode, so it has to be visible on both backgrounds. For another format, also change the file name where it is used:

### Angular

`index.html`, `app/app.ts` and the `assets` in `apps/web/angular.json`.

### React

`index.html`, `src/app.tsx` and the list in `apps/web-react/vite.config.ts`.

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

The app follows the device. Users can choose light or dark in the footer. The browser remembers this in its local storage, under `color-scheme`. `color-scheme.js` of the theme applies the choice before the page is drawn, so that it does not appear in the wrong colors first.

To offer only one mode, set `color-scheme: light;` or `color-scheme: dark;` in the first rule of `theme.css`. Then remove the two rules for `data-color-scheme`, `color-scheme.js` with its line in `index.html`, the tests for the choice in `e2e/tests/theme.spec.ts`, and these:

### Angular

The `<footer>` in `app.ts` with its import, `color-scheme-setting.ts`, and the file name in `angular.json`.

### React

The `<footer>` in `app.tsx` with its import, `color-scheme-setting.tsx`, and the file name in `vite.config.ts`.

## Mails

The mails have the same name, colors and logo, in files of their own. See [Change the mails](mails.md).

## With another framework

Nothing in `theme/` depends on a framework. Another web app can use the folder as it is, if it loads `theme.css` and `color-scheme.js` and uses the same variables.
