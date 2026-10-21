import { expect, test } from 'vitest';
import { isList, isPlainObject } from '../src/index';

test('a list is told apart from one value', () => {
  expect(isList([1, 2])).toBe(true);
  expect(isList(1)).toBe(false);
  expect(isList({ block: 'b1' })).toBe(false);
});

test('a plain object is neither a list nor null', () => {
  expect(isPlainObject({ text: 'hi' })).toBe(true);
  expect(isPlainObject([1])).toBe(false);
  expect(isPlainObject(null)).toBe(false);
  expect(isPlainObject(undefined)).toBe(false);
});
