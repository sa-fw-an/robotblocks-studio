import { expect, test } from 'vitest';
import { readArg } from '../link-input';

test("a link's number is the whole number in the page's arg field", () => {
  expect(readArg({ arg: 7 })).toBe(7);
  expect(readArg({ arg: '12' })).toBe(12);
  expect(readArg({ arg: 3.9 })).toBe(3);
});

test('a page with no number in arg gives none', () => {
  expect(readArg({ arg: 'seven' })).toBeUndefined();
  expect(readArg({ other: 7 })).toBeUndefined();
  expect(readArg([7])).toBeUndefined();
  expect(readArg(null)).toBeUndefined();
});
