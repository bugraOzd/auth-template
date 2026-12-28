// Prints which projects cli.yml has to create and test, as an output of a step in GitHub Actions.
import { WEB_CHOICES, type WebChoice } from '../src/options.ts';

/** One job of the matrix, with the values of the flags of the CLI. */
export interface TestedProject {
  web: WebChoice;
  providers: string;
  'admin-ui': '--admin-ui' | '--no-admin-ui';
}

const ALL: readonly TestedProject[] = WEB_CHOICES.flatMap((web) =>
  ['google,github', 'google', 'github', 'none'].flatMap((providers) =>
    (web === 'none'
      ? (['--no-admin-ui'] as const)
      : (['--admin-ui', '--no-admin-ui'] as const)
    ).map((adminUi) => ({
      web,
      providers,
      'admin-ui': adminUi,
    })),
  ),
);

/** Each choice of providers, each web app with and without the admin pages, and none. */
const SAMPLE: readonly TestedProject[] = [
  { web: 'angular', providers: 'google,github', 'admin-ui': '--admin-ui' },
  { web: 'angular', providers: 'google', 'admin-ui': '--no-admin-ui' },
  { web: 'react', providers: 'github', 'admin-ui': '--admin-ui' },
  { web: 'react', providers: 'none', 'admin-ui': '--no-admin-ui' },
  { web: 'none', providers: 'google', 'admin-ui': '--no-admin-ui' },
];

export function chooseProjects(choice: string): readonly TestedProject[] {
  switch (choice) {
    case 'all':
      return ALL;
    case 'sample':
      return SAMPLE;
    case 'angular':
    case 'react':
    case 'none':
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

if (import.meta.main) {
  console.log(`list=${JSON.stringify(chooseProjects(process.argv[2] ?? ''))}`);
}
