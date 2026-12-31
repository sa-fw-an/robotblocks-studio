import { expect, test } from 'vitest';
import { isList, isPlainObject } from '../src/index';

test('a list, a plain object and one value are told apart', () => {
  const values = [[1, 2], { block: 'b1' }, 1, null, undefined];

  expect(values.map(isList)).toEqual([true, false, false, false, false]);
  expect(values.map(isPlainObject)).toEqual([false, true, false, false, false]);
});
