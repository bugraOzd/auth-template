import { removeLockedImporter, removeRootDependency, renameLockedImporter } from './lockfile.ts';
import { removeWebApps } from './no-web-app.ts';
import type { WebApp, WebChoice } from './options.ts';
import type { Project } from './project.ts';

/**
 * Keeps one of the two web apps, always in `apps/web`, or none, so that the project has no choice
 * left.
 */
export function keepWebApp(project: Project, web: WebChoice): void {
  // Before the folder of the React app gets its new name.
  removeChoice(project);
  if (web === 'none') {
    keepInstructions(project, null);
    removeWebApps(project);
    return;
  }
  // The guide for people who bring their own.
  project.remove('docs/connect-a-frontend.md');
  project.removeLines('AGENTS.md', 'connect-a-frontend.md', 1);
  if (web === 'react') keepReact(project);
  else keepAngular(project);
  keepStyleRule(project);
  keepInstructions(project, web);
}

function keepAngular(project: Project): void {
  project.remove('apps/web-react/');
  removeLockedImporter(project, 'apps/web-react');
  removeRootDependency(project, 'eslint-plugin-react-hooks');
  project.removeLines('eslint.config.js', 'import reactHooks', 1);
  project.cut('eslint.config.js', "  {\n    files: ['apps/web-react/", '  prettier,\n');

  // It is about a stylesheet that only the React app has.
  project.remove('e2e/tests/auth-styles.spec.ts');
}

function keepReact(project: Project): void {
  project.remove('apps/web/');
  removeLockedImporter(project, 'apps/web');
  removeRootDependency(project, 'angular-eslint');
  project.removeLines('eslint.config.js', 'import angular', 1);
  project.cut(
    'eslint.config.js',
    "  {\n    files: ['apps/web/src/**/*.ts'],",
    "  {\n    files: ['apps/web-react/",
  );
  project.replace('eslint.config.js', "'**/.angular/', ", '');
  for (const path of ['.gitignore', '.dockerignore', '.prettierignore']) {
    project.removeLines(path, '.angular', 1);
  }
  // Only packages of Angular use these.
  for (const name of ['lmdb', 'msgpackr-extract']) {
    project.removeLines('pnpm-workspace.yaml', name, 1);
  }

  const styles = 'e2e/tests/auth-styles.spec.ts';
  project.removeLines(styles, "from '../playwright.config'", 1);
  project.removeLines(styles, 'test.skip(', 2);
  project.replace(styles, '{ existsSync, readFileSync }', '{ readFileSync }');
  project.replace(
    styles,
    '`../../apps/${WEB_APP}/src/auth/auth.css`',
    "'../../apps/web/src/auth/auth.css'",
  );

  project.rename('apps/web-react/', 'apps/web/');
  renameLockedImporter(project, 'apps/web-react', 'apps/web');
  project.replaceEverywhere('web-react', 'web');
}

/** Writes the style rule of the kept web app into the policy, instead of including a file with it. */
function keepStyleRule(project: Project): void {
  const file = 'apps/web/nginx-style-src.conf';
  const [, comment, rule] = /^(# .+)\nset \$style_src "(.+)";\n$/.exec(project.read(file)) ?? [];
  if (!comment || !rule) throw new Error(`${file} is not a comment and a rule`);
  project.remove(file);
  project.removeLines('Dockerfile', 'nginx-style-src.conf', 1);
  const nginx = 'nginx.conf.template';
  project.removeLines(nginx, 'include /etc/nginx/style-src.conf;', 1);
  project.replace(nginx, '# Sets $style_src, which differs between the web apps.', comment);
  project.replace(nginx, '$style_src', rule);
}

/** Removes the variable WEB_APP, which chooses the web app in the template. */
function removeChoice(project: Project): void {
  project.removeLines('Dockerfile', '# The folder in apps/ of the web app to use', 1);
  project.removeLines('Dockerfile', 'ARG WEB_APP', 2);
  project.replaceAll('Dockerfile', '${WEB_APP}', 'web');

  for (const path of ['compose.yaml', 'compose.production.yaml']) {
    project.replace(path, '      args:\n        WEB_APP: ${WEB_APP:-web}\n', '');
  }
  project.replaceAll('compose.yaml', '${WEB_APP:-web}', 'web');

  const ci = '.github/workflows/ci.yml';
  project.cut(ci, '  # A pull request runs what its changes', '  checks:\n');
  project.removeLines(ci, 'needs: changes', 5);
  project.replace(ci, 'pnpm ${{ needs.changes.outputs.build }} run build', 'pnpm build');
  project.cut(ci, '    name: browser ${{ matrix.app }}\n', '    runs-on: ubuntu-latest\n');
  project.cut(
    ci,
    '    strategy:\n      fail-fast: false\n      matrix:\n        app:',
    '    services:\n',
  );
  project.removeLines(ci, ' if: needs.changes.outputs.', 9);
  project.removeLines(ci, ' if: contains(fromJSON(needs.changes.outputs.', 2);
  project.replace(ci, ' --build-arg "WEB_APP=$WEB_APP"', '');
  project.cutToEnd(ci, '\n  # The one check of this workflow');

  const config = 'e2e/playwright.config.ts';
  project.cut(config, '/** The folder of the web app', '/**\n * Set to an image');
  project.replace(config, '${WEB_APP}', 'web');
}

const HEADINGS: Record<WebApp, string> = { angular: 'Angular', react: 'React' };

/**
 * The guides and instructions have parts for one framework, under `### Angular` or `### React`.
 * Keeps those for the chosen one, without the heading. Null keeps none of them.
 */
function keepInstructions(project: Project, web: WebApp | null): void {
  const kept = web && HEADINGS[web];
  const headings = Object.values(HEADINGS);
  for (const path of [...project.files.keys()].filter((name) => name.endsWith('.md'))) {
    const text = project.read(path);
    if (!headings.some((heading) => text.includes(`\n### ${heading}\n`))) continue;
    const parts = text
      .split(/^(?=#{2,3} )/m)
      .filter(
        (part) =>
          !headings.some((heading) => heading !== kept && part.startsWith(`### ${heading}\n`)),
      )
      .map((part) =>
        kept && part.startsWith(`### ${kept}\n`) ? part.replace(/^.*\n\n/, '') : part,
      );
    project.write(path, `${parts.join('').trimEnd()}\n`);
  }
}
