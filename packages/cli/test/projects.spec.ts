import { describe, expect, it } from 'vitest';
import { chooseProjects, providersOf } from '../scripts/projects.ts';

const titles = (choice: string) =>
  chooseProjects(choice).map(
    ({ web, providers, 'admin-ui': adminUi }) => `${web} ${providers} ${adminUi}`,
  );

describe('the projects to test', () => {
  it.each([
    ['all', 16],
    ['angular', 8],
    ['react', 8],
    ['api', 4],
    ['sample', 4],
  ])('has different projects for %s', (choice, count) => {
    expect(new Set(titles(choice)).size).toBe(count);
    expect(titles('all')).toEqual(expect.arrayContaining(titles(choice)));
  });

  it('covers every choice in the sample for a pull request', () => {
    const sample = chooseProjects('sample');
    expect(new Set(sample.map((project) => `${project.web} ${project['admin-ui']}`)).size).toBe(4);
  });

  it.each(['all', 'angular', 'react', 'api', 'sample'])(
    'tests the API once for each choice of login providers (%s)',
    (choice) => {
      expect(providersOf(chooseProjects(choice))).toEqual([
        'google,github',
        'google',
        'github',
        'none',
      ]);
    },
  );

  it('refuses an unknown choice', () => {
    expect(() => chooseProjects('')).toThrow('Unknown choice');
  });
});
