/**
 * The look of all mails. docs/mails.md says how to change it.
 *
 * The values repeat the name and colors of the web app, because most mail programs do not know the
 * CSS that theme.css uses. mail-theme.spec.ts fails when they differ.
 */
export const mailTheme = {
  name: 'AuthTemplate',
  /** A PNG next to this file, twice as large as it is shown, so that it is sharp on phones. */
  logo: { file: 'logo.png', width: 32, height: 32 },
  /** Fonts that devices have. Many mail programs do not load others. */
  font: "system-ui, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  light: {
    text: '#1c2024',
    /** Behind the content */
    background: '#ffffff',
    /** Around the content */
    raised: '#f4f5f7',
    line: '#dcdfe4',
    /** Links and buttons */
    accent: '#0b57b7',
    /** Text on buttons */
    'on-accent': '#ffffff',
  },
  /** Only some mail programs use these. Others show the light colors or change them on their own. */
  dark: {
    text: '#edeef0',
    background: '#14171a',
    raised: '#1e2226',
    line: '#333940',
    accent: '#8ab8ff',
    'on-accent': '#0c1a2e',
  },
};
