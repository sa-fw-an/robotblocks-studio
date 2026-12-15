import { expect, test } from 'vitest';
import { cellAfterKey, placeInside } from '../src/index';

const SIZE = { rows: 3, columns: 4 };
const MIDDLE = { row: 1, column: 1 };

test('the arrow keys move one cell up, down, left or right', () => {
  expect(cellAfterKey('ArrowUp', MIDDLE, SIZE, false)).toEqual({ row: 0, column: 1 });
  expect(cellAfterKey('ArrowDown', MIDDLE, SIZE, false)).toEqual({ row: 2, column: 1 });
  expect(cellAfterKey('ArrowLeft', MIDDLE, SIZE, false)).toEqual({ row: 1, column: 0 });
  expect(cellAfterKey('ArrowRight', MIDDLE, SIZE, false)).toEqual({ row: 1, column: 2 });
});

test('at the edge of the grid the focus stays where it is', () => {
  const corner = { row: 2, column: 3 };
  expect(cellAfterKey('ArrowDown', corner, SIZE, false)).toEqual(corner);
  expect(cellAfterKey('ArrowRight', corner, SIZE, false)).toEqual(corner);
});

test('Home and End go to the first and last cell of the row', () => {
  expect(cellAfterKey('Home', MIDDLE, SIZE, false)).toEqual({ row: 1, column: 0 });
  expect(cellAfterKey('End', MIDDLE, SIZE, false)).toEqual({ row: 1, column: 3 });
});

test('right to left, Left goes to the next cell, following the mirrored grid', () => {
  expect(cellAfterKey('ArrowLeft', MIDDLE, SIZE, true)).toEqual({ row: 1, column: 2 });
});

test('other keys do not move the focus', () => {
  expect(cellAfterKey(' ', MIDDLE, SIZE, false)).toBeUndefined();
});

test('a place outside a smaller grid moves to its nearest cell', () => {
  expect(placeInside({ row: 5, column: -1 }, SIZE)).toEqual({ row: 2, column: 0 });
});
