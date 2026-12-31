import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import {
  addColumnAfter,
  addRow,
  canSplit,
  changeRow,
  clearMarks,
  joinWithNext,
  removeColumn,
  removeRow,
  setLyric,
  splitColumn,
  toggleCell,
  tupletCount,
} from '../grid';
import type { Grid, GridRow } from '../grid';
import { sortRows } from '../sort-rows';
import { PITCHES } from './pitches-stand-in';

const QUARTER = makeFraction(1, 4);

function makeGrid(): Grid {
  return {
    rows: [
      { kind: 'pitch', pitch: { name: 'mi', octave: 4 } },
      { kind: 'pitch', pitch: { name: 'sol', octave: 4 } },
      { kind: 'drum', drum: 'snare' },
    ],
    columns: [
      { value: QUARTER, marked: [] },
      { value: QUARTER, marked: [] },
    ],
    hasLyrics: false,
  };
}

test('clicking a cell marks it, and clicking it again unmarks it', () => {
  const marked = toggleCell(makeGrid(), 1, 0);
  expect(marked.columns[1]?.marked).toEqual([0]);
  expect(toggleCell(marked, 1, 0).columns[1]?.marked).toEqual([]);
});

test('several marks in one column make a chord, kept in row order', () => {
  const grid = toggleCell(toggleCell(makeGrid(), 0, 2), 0, 0);
  expect(grid.columns[0]?.marked).toEqual([0, 2]);
});

test('clear unmarks every cell but keeps the rows and columns', () => {
  const grid = clearMarks(toggleCell(makeGrid(), 0, 1));
  expect(grid.columns.map((column) => column.marked)).toEqual([[], []]);
  expect(grid.rows).toHaveLength(3);
});

test('splitting a 1/4 column in 3 makes a triplet of 1/12 notes with the same marks', () => {
  const grid = splitColumn(toggleCell(makeGrid(), 0, 1), 0, 3);
  expect(grid.columns.slice(0, 3)).toEqual([
    { value: makeFraction(1, 12), marked: [1] },
    { value: makeFraction(1, 12), marked: [1] },
    { value: makeFraction(1, 12), marked: [1] },
  ]);
  expect(tupletCount(makeFraction(1, 12))).toBe(3);
  expect(tupletCount(QUARTER)).toBe(1);
});

test('a column can not be split into notes shorter than 1/256', () => {
  const grid: Grid = { ...makeGrid(), columns: [{ value: makeFraction(1, 128), marked: [] }] };
  expect(canSplit(grid, 0, 2)).toBe(true);
  expect(canSplit(grid, 0, 3)).toBe(false);
  expect(splitColumn(grid, 0, 3)).toBe(grid);
});

test('joining a column with the next one makes one longer note with the first marks', () => {
  const grid = joinWithNext(toggleCell(toggleCell(makeGrid(), 0, 0), 1, 1), 0);
  expect(grid.columns).toEqual([{ value: makeFraction(1, 2), marked: [0] }]);
});

test('adding a column puts an empty note of the same value after it', () => {
  const grid = addColumnAfter(toggleCell(makeGrid(), 0, 0), 0);
  expect(grid.columns.map((column) => column.marked)).toEqual([[0], [], []]);
});

test('the last column and the last row stay, so the grid is never empty', () => {
  const oneColumn = removeColumn(makeGrid(), 0);
  expect(removeColumn(oneColumn, 0).columns).toHaveLength(1);
  const oneRow = removeRow(removeRow(makeGrid(), 0), 0);
  expect(removeRow(oneRow, 0).rows).toHaveLength(1);
});

test('removing a row moves the marks below it up', () => {
  const grid = removeRow(toggleCell(toggleCell(makeGrid(), 0, 0), 0, 2), 1);
  expect(grid.columns[0]?.marked).toEqual([0, 1]);
});

test('a new pitch row goes under the last pitch, and the marks below it move down with their rows', () => {
  const added = addRow(toggleCell(makeGrid(), 0, 2), {
    kind: 'pitch',
    pitch: { name: 'do', octave: 5 },
  });
  expect(added.rowIndex).toBe(2);
  expect(added.grid.rows[2]).toEqual({ kind: 'pitch', pitch: { name: 'do', octave: 5 } });
  expect(added.grid.columns[0]?.marked).toEqual([3]);
});

test('a new drum row goes under the last drum, and with no row of its kind under the last pitch', () => {
  const kick: GridRow = { kind: 'drum', drum: 'kick' };
  expect(addRow(makeGrid(), kick).rowIndex).toBe(3);
  expect(addRow(makeGrid(), { kind: 'hertz', hertz: 392 }).rowIndex).toBe(2);
});

test('changing a row keeps its marks, so the notes stay where they were', () => {
  const changed = changeRow(toggleCell(makeGrid(), 1, 0), 0, { kind: 'hertz', hertz: 392 });
  expect(changed.rows[0]).toEqual({ kind: 'hertz', hertz: 392 });
  expect(changed.columns[1]?.marked).toEqual([0]);
});

test('splitting a column gives its words to the first part, and Clear empties the words too', () => {
  const sung = setLyric(toggleCell(makeGrid(), 0, 1), 0, 'la');
  const split = splitColumn(sung, 0, 2);
  expect(split.columns.map((column) => column.lyric)).toEqual(['la', undefined, undefined]);
  expect(clearMarks(sung).columns[0]).toEqual({ value: QUARTER, marked: [] });
});

test('sort puts the highest pitch first, drums last, and merges rows that name the same pitch', () => {
  const grid: Grid = {
    rows: [
      { kind: 'drum', drum: 'kick' },
      { kind: 'pitch', pitch: { name: 'do', octave: 4 } },
      { kind: 'hertz', hertz: 440 },
      { kind: 'pitch', pitch: { name: 'G', octave: 4 } },
      { kind: 'pitch', pitch: { name: 'do', octave: 4 } },
      { kind: 'hertz', hertz: 450 },
    ],
    columns: [{ value: QUARTER, marked: [0, 4] }],
    hasLyrics: false,
  };
  const sorted = sortRows(grid, PITCHES);
  expect(sorted.rows).toEqual([
    { kind: 'hertz', hertz: 450 },
    { kind: 'hertz', hertz: 440 },
    { kind: 'pitch', pitch: { name: 'G', octave: 4 } },
    { kind: 'pitch', pitch: { name: 'do', octave: 4 } },
    { kind: 'drum', drum: 'kick' },
  ]);
  expect(sorted.columns[0]?.marked).toEqual([3, 4]);
});
