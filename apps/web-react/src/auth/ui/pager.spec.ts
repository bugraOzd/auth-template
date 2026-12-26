import { toPage } from './page-number';

it.each([
  ['3', 3],
  [null, 1],
  ['0', 1],
  ['-1', 1],
  ['1.5', 1],
  ['x', 1],
])('reads the page %s as %s', (value, page) => {
  expect(toPage(value)).toBe(page);
});
