import { expect, test } from 'vitest';
import { emptyCells, findNotes, resizeCells, toggleCell } from '../grid-notes';

test('neighbouring cells that are on in one row join into one longer note', () => {
  const cells = [
    [true, true, true, false, true],
    [false, true, false, false, false],
  ];

  expect(findNotes(cells)).toEqual([
    { row: 0, start: 0, length: 3 },
    { row: 0, start: 4, length: 1 },
    { row: 1, start: 1, length: 1 },
  ]);
});

test('an empty grid has no notes', () => {
  expect(findNotes(emptyCells(8, 16))).toEqual([]);
});

test('toggling a cell switches only that cell, and toggling again switches it back', () => {
  const once = toggleCell(emptyCells(2, 3), 1, 2);

  expect(once).toEqual([
    [false, false, false],
    [false, false, true],
  ]);
  expect(toggleCell(once, 1, 2)).toEqual(emptyCells(2, 3));
});

test('more columns keep the cells that fit and add cells that are off; fewer cut the end', () => {
  const cells = [[true, false, true]];

  expect(resizeCells(cells, 5)).toEqual([[true, false, true, false, false]]);
  expect(resizeCells(cells, 2)).toEqual([[true, false]]);
});
