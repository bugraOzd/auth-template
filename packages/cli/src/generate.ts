import { createEnv } from './env-file.ts';
import { keepProviders, removeAdminUi, useMailServer } from './features.ts';
import type { Options } from './options.ts';
import { pruneLockfile } from './lockfile.ts';
import { type Files, Project } from './project.ts';
import { createReadme } from './readme.ts';
import { keepWebApp } from './web-app.ts';

const OPEN_QUESTIONS_URL =
  'https://github.com/bugraOzd/auth-template/blob/main/docs/OPEN_QUESTIONS.md';

/** Turns the files of the template into those of a project. Touches neither disk nor network. */
export function generate(template: Files, options: Options): Files {
  const project = new Project(template);

  keepWebApp(project, options.web);
  if (options.smtp) useMailServer(project, options.smtp);
  if (!options.adminUi) removeAdminUi(project, options.web);
  keepProviders(project, options.providers, options.web);
  pruneLockfile(project);

  // The license asks to keep its text and copyright line. It says nothing about the code that is
  // added later, so the packages of the project do not claim a license.
  const license = project.read('LICENSE');
  project.remove('LICENSE');
  for (const path of ['', 'apps/api/', 'apps/web/', 'e2e/', 'theme/']) {
    project.removeLines(`${path}package.json`, '"license": "MIT"', 1);
  }
  project.replace('docs/SECURITY.md', reportingOf(project), 'There is no reporting process yet.');

  // AGENTS.md is for all AI assistants. Claude Code also reads CLAUDE.md, which imports it.
  project.cut('AGENTS.md', '## Which file to read\n', '## What this is\n');
  project.write('CLAUDE.md', '@AGENTS.md\n');

  const title = titleOf(options.name);
  project.removeLines('.prettierignore', 'CLAUDE.md', 1);
  project.removeLines('.prettierignore', 'SPEC.md', 1);
  project.replaceEverywhere('AuthTemplate', title);
  project.replaceEverywhere('auth-template', options.name);
  // The user and the name of the database
  project.replaceEverywhere('authtemplate', 'app');
  // After the renaming, because these link to the template.
  project.replaceEverywhere('](OPEN_QUESTIONS.md', `](${OPEN_QUESTIONS_URL}`);
  project.replace('docs/SECURITY.md', ']: OPEN_QUESTIONS.md', `]: ${OPEN_QUESTIONS_URL}`);
  project.write('README.md', createReadme(project.read('README.md'), title, options));

  project.write('LICENSE-TEMPLATE', license);

  project.write('.env', createEnv(project.read('.env.example'), options));
  return project.files;
}

/** How to report a vulnerability in the template, which is the wrong place for one in a project. */
function reportingOf(project: Project): string {
  const text = /## Reporting a vulnerability\n\n(.+)\n/.exec(project.read('docs/SECURITY.md'))?.[1];
  if (!text) throw new Error('docs/SECURITY.md does not say how to report a vulnerability');
  return text;
}

/** `my-app` becomes `My App`. */
function titleOf(name: string): string {
  return name
    .split('-')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}
