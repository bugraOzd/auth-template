import { describe, expect, it } from 'vitest';
import { chooseProjects } from '../scripts/projects.ts';

const titles = (choice: string) =>
  chooseProjects(choice).map(
    ({ web, providers, 'admin-ui': adminUi }) => `${web} ${providers} ${adminUi}`,
  );

describe('the projects to test', () => {
  it.each([
    ['all', 20],
    ['angular', 8],
    ['react', 8],
    ['none', 4],
    ['api', 4],
    ['sample', 5],
  ])('has different projects for %s', (choice, count) => {
    expect(new Set(titles(choice)).size).toBe(count);
    expect(titles('all')).toEqual(expect.arrayContaining(titles(choice)));
  });

  it('covers every choice in the sample for a pull request', () => {
    const sample = chooseProjects('sample');
    expect(new Set(sample.map(({ providers }) => providers)).size).toBe(4);
    expect(new Set(sample.map((project) => `${project.web} ${project['admin-ui']}`)).size).toBe(5);
  });

  it('refuses an unknown choice', () => {
    expect(() => chooseProjects('')).toThrow('Unknown choice');
  });
});
