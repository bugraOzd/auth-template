// Prints which projects cli.yml has to create and test, as outputs of a step in GitHub Actions:
//   list       the projects
//   providers  their choices of login providers, each once, for the tests of the API
import { WEB_APPS, type WebApp } from '../src/options.ts';

/** One job of the matrix, with the values of the flags of the CLI. */
export interface TestedProject {
  web: WebApp;
  providers: string;
  'admin-ui': '--admin-ui' | '--no-admin-ui';
}

const ALL: readonly TestedProject[] = WEB_APPS.flatMap((web) =>
  ['google,github', 'google', 'github', 'none'].flatMap((providers) =>
    (['--admin-ui', '--no-admin-ui'] as const).map((adminUi) => ({
      web,
      providers,
      'admin-ui': adminUi,
    })),
  ),
);

/** Each choice of providers once, and each web app with and without the admin pages. */
const SAMPLE: readonly TestedProject[] = [
  { web: 'angular', providers: 'google,github', 'admin-ui': '--admin-ui' },
  { web: 'angular', providers: 'google', 'admin-ui': '--no-admin-ui' },
  { web: 'react', providers: 'github', 'admin-ui': '--admin-ui' },
  { web: 'react', providers: 'none', 'admin-ui': '--no-admin-ui' },
];

export function chooseProjects(choice: string): readonly TestedProject[] {
  switch (choice) {
    case 'all':
      return ALL;
    case 'sample':
      return SAMPLE;
    case 'angular':
    case 'react':
      return ALL.filter(({ web }) => web === choice);
    case 'api':
      // The browser tests of the admin pages use more of the API.
      return ALL.filter(
        (project) => project.web === 'react' && project['admin-ui'] === '--admin-ui',
      );
    default:
      throw new Error(`Unknown choice ${choice}`);
  }
}

export const providersOf = (projects: readonly TestedProject[]) => [
  ...new Set(projects.map(({ providers }) => providers)),
];

if (import.meta.main) {
  const projects = chooseProjects(process.argv[2] ?? '');
  console.log(`list=${JSON.stringify(projects)}`);
  console.log(`providers=${JSON.stringify(providersOf(projects))}`);
}
