import { expect, it } from 'vitest';
import { changedWebApps } from '../scripts/changed-web-apps.ts';

const ANGULAR = 'apps/web/src/app/app.ts';
const REACT = 'apps/web-react/src/app.tsx';

it.each([
  ['a change in the Angular app', [ANGULAR], ['angular']],
  ['a change in the React app', [REACT, 'apps/web-react/package.json'], ['react']],
  ['a change in both', [REACT, ANGULAR], ['angular', 'react']],
  ['a change of the API', ['apps/api/src/main.ts'], ['angular', 'react']],
  ['a shared file next to a web app', [REACT, 'pnpm-lock.yaml'], ['angular', 'react']],
  ['the theme', ['theme/theme.css'], ['angular', 'react']],
  ['a folder that nobody knows', ['apps/web-vue/index.html'], ['angular', 'react']],
  ['no files', [], ['angular', 'react']],
])('tests the right web apps for %s', (_, files, apps) => {
  expect(changedWebApps(files)).toEqual(apps);
});
