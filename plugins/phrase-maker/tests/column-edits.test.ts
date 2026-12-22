import { addFractions, fractionToText, makeFraction } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import {
  NOTE_LENGTHS,
  canSetTupletCount,
  changeLength,
  countDroppedNotes,
  duplicateColumn,
  findTuplet,
  nearestLength,
  setTupletCount,
  stepLength,
} from '../column-edits';
import { splitColumn, tupletCount } from '../grid';
import type { Grid } from '../grid';

const QUARTER = makeFraction(1, 4);
const TRIPLET_EIGHTH = makeFraction(1, 12);

// A 1/4 note on mi, a triplet of 1/12 notes (sol, mi, sol, the last one sung "la"), then a 1/2 note.
function makeGrid(): Grid {
  return {
    rows: [
      { kind: 'pitch', pitch: { name: 'mi', octave: 4 } },
      { kind: 'pitch', pitch: { name: 'sol', octave: 4 } },
    ],
    columns: [
      { value: QUARTER, marked: [0] },
      { value: TRIPLET_EIGHTH, marked: [1] },
      { value: TRIPLET_EIGHTH, marked: [0] },
      { value: TRIPLET_EIGHTH, marked: [1], lyric: 'la' },
      { value: makeFraction(1, 2), marked: [] },
    ],
    hasLyrics: false,
  };
}

function valuesOf(grid: Grid): string[] {
  return grid.columns.map((column) => fractionToText(column.value));
}

function totalTime(values: Fraction[]): string {
  return fractionToText(values.reduce(addFractions));
}

test('splitting a 1/4 note into 4 gives four plain 1/16 notes', () => {
  const grid = splitColumn(makeGrid(), 0, 4);

  expect(valuesOf(grid).slice(0, 4)).toEqual(['1/16', '1/16', '1/16', '1/16']);
  expect(tupletCount(makeFraction(1, 16))).toBe(1);
});

test('splitting a 1/4 note into 5 gives a tuplet of five 1/20 notes in the time of the 1/4', () => {
  const grid = splitColumn(makeGrid(), 0, 5);

  expect(valuesOf(grid).slice(0, 5)).toEqual(['1/20', '1/20', '1/20', '1/20', '1/20']);
  expect(findTuplet(grid, 2)).toEqual({ start: 0, count: 5, total: QUARTER });
});

test('a note of a triplet finds its whole triplet, and a plain note finds none', () => {
  expect(findTuplet(makeGrid(), 2)).toEqual({ start: 1, count: 3, total: QUARTER });
  expect(findTuplet(makeGrid(), 0)).toBeUndefined();
  expect(findTuplet(makeGrid(), 4)).toBeUndefined();
});

test('duplicating a plain note puts a copy with its marks and words right after it', () => {
  const grid = duplicateColumn(makeGrid(), 0);

  expect(valuesOf(grid)).toEqual(['1/4', '1/4', '1/12', '1/12', '1/12', '1/2']);
  expect(grid.columns[1]).toEqual(makeGrid().columns[0]);
});

test('duplicating a note of a triplet copies the whole triplet, so each triplet still fills a 1/4', () => {
  const grid = duplicateColumn(makeGrid(), 2);

  expect(valuesOf(grid)).toEqual(['1/4', '1/12', '1/12', '1/12', '1/12', '1/12', '1/12', '1/2']);
  expect(grid.columns.slice(4, 7)).toEqual(makeGrid().columns.slice(1, 4));
});

test('changing a 1/4 note to a dotted 1/8 keeps its marks', () => {
  const grid = changeLength(makeGrid(), 0, makeFraction(3, 16));

  expect(grid.columns[0]).toEqual({ value: makeFraction(3, 16), marked: [0] });
});

test('a note of a tuplet keeps its length: its tuplet count changes it instead', () => {
  const grid = makeGrid();

  expect(changeLength(grid, 1, QUARTER)).toBe(grid);
});

test('the lengths to pick run from a whole note to a dotted 1/32, each plain and dotted', () => {
  expect(NOTE_LENGTHS.map(fractionToText)).toEqual([
    ...['1', '3/2', '1/2', '3/4', '1/4', '3/8'],
    ...['1/8', '3/16', '1/16', '3/32', '1/32', '3/64'],
  ]);
});

test('a triplet turned into 5 notes keeps its 1/4 of time, and the new notes come empty', () => {
  const grid = setTupletCount(makeGrid(), 1, 5);
  const tuplet = grid.columns.slice(1, 6);

  expect(totalTime(tuplet.map((column) => column.value))).toBe('1/4');
  expect(valuesOf(grid)).toEqual(['1/4', '1/20', '1/20', '1/20', '1/20', '1/20', '1/2']);
  expect(tuplet.map((column) => column.marked)).toEqual([[1], [0], [1], [], []]);
  expect(tuplet[2]?.lyric).toBe('la');
});

test('a triplet turned into 4 notes becomes plain 1/16 notes', () => {
  const grid = setTupletCount(makeGrid(), 3, 4);

  expect(valuesOf(grid)).toEqual(['1/4', '1/16', '1/16', '1/16', '1/16', '1/2']);
  expect(findTuplet(grid, 1)).toBeUndefined();
});

test('a triplet turned into 2 notes drops the third note and its marks, and says how many', () => {
  const grid = makeGrid();

  expect(countDroppedNotes(grid, 1, 2)).toBe(1);
  expect(countDroppedNotes(grid, 1, 5)).toBe(0);
  expect(setTupletCount(grid, 1, 2).columns.slice(1, 3)).toEqual([
    { value: makeFraction(1, 8), marked: [1] },
    { value: makeFraction(1, 8), marked: [0] },
  ]);
});

test('a tuplet can not hold notes shorter than 1/256', () => {
  const tiny = makeFraction(1, 96);
  const grid: Grid = { ...makeGrid(), columns: [1, 2, 3].map(() => ({ value: tiny, marked: [] })) };

  expect(canSetTupletCount(grid, 0, 9)).toBe(false);
  expect(setTupletCount(grid, 0, 9)).toBe(grid);
  expect(canSetTupletCount(grid, 0, 5)).toBe(true);
});

test('a length snaps to the nearest plain or dotted note value', () => {
  expect(nearestLength(0.27)).toEqual(QUARTER);
  expect(nearestLength(0.36)).toEqual(makeFraction(3, 8));
  expect(nearestLength(-1)).toEqual(makeFraction(1, 32));
});

test('a longer step takes a 1/4 note to a dotted 1/4, and a triplet note keeps its value', () => {
  expect(valuesOf(stepLength(makeGrid(), 0, true))[0]).toBe('3/8');
  expect(valuesOf(stepLength(makeGrid(), 0, false))[0]).toBe('3/16');
  expect(valuesOf(stepLength(makeGrid(), 1, true))[1]).toBe('1/12');
});
