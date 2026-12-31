import { expect, test } from 'vitest';
import { cellAfterKey, placeInside } from '../src/index';

const SIZE = { rows: 3, columns: 4 };
const MIDDLE = { row: 1, column: 1 };
const LAST = { row: 2, column: 3 };

test.each([
  ['ArrowUp', MIDDLE, false, { row: 0, column: 1 }],
  ['ArrowDown', MIDDLE, false, { row: 2, column: 1 }],
  ['ArrowLeft', MIDDLE, false, { row: 1, column: 0 }],
  ['ArrowRight', MIDDLE, false, { row: 1, column: 2 }],
  ['ArrowLeft', MIDDLE, true, { row: 1, column: 2 }],
  ['ArrowDown', LAST, false, LAST],
  ['ArrowRight', LAST, false, LAST],
  ['Home', MIDDLE, false, { row: 1, column: 0 }],
  ['End', MIDDLE, false, { row: 1, column: 3 }],
  [' ', MIDDLE, false, undefined],
])('%s from %o, right to left: %s, goes to %o', (key, from, isMirrored, to) => {
  expect(cellAfterKey(key, from, SIZE, isMirrored)).toEqual(to);
});

test('a place outside a smaller grid moves to its nearest cell', () => {
  expect(placeInside({ row: 5, column: -1 }, SIZE)).toEqual({ row: 2, column: 0 });
});
