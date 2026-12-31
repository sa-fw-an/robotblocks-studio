import { expect, test } from 'vitest';
import { isSameData } from '../same-data';

test('two values are the same data only with the same fields, all the way in', () => {
  const head = { step: 34, sign: undefined, range: { top: 40 }, dots: [1, 2] };

  expect(isSameData(head, { ...head, range: { top: 40 }, dots: [1, 2] })).toBe(true);
  expect(isSameData(head, { ...head, range: { top: 41 } })).toBe(false);
  expect(isSameData(head, { ...head, dots: [1] })).toBe(false);
  expect(isSameData({ sign: undefined }, { step: undefined })).toBe(false);
  expect(isSameData(null, {})).toBe(false);
});
