import { fractionToText, makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { Grid } from '../grid';
import { gridToSave, readOwnRows, restoreGrid } from '../saved-grid';

const QUARTER = makeFraction(1, 4);
const SETUP: Grid = {
  rows: [
    { kind: 'pitch', pitch: { name: 'sol', octave: 4 } },
    { kind: 'drum', drum: 'snare' },
  ],
  columns: [
    { value: QUARTER, marked: [] },
    { value: QUARTER, marked: [] },
  ],
  hasLyrics: false,
};
const MARKED: Grid = {
  ...SETUP,
  columns: [
    { value: QUARTER, marked: [0, 1], lyric: 'twin' },
    { value: makeFraction(1, 12), marked: [] },
  ],
  hasLyrics: true,
};
function keep(grid: Grid) {
  return gridToSave(grid, SETUP, true);
}

test('kept cells come back when the same tool block opens the window again', () => {
  expect(restoreGrid(keep(MARKED), SETUP)).toEqual(MARKED);
});

test("when the tool block's rows have moved, the kept marks stay on their rows", () => {
  const swapped: Grid = { ...SETUP, rows: [...SETUP.rows].reverse() };
  const marked: Grid = { ...MARKED, columns: [{ value: QUARTER, marked: [1] }] };

  const restored = restoreGrid(keep(marked), swapped);

  expect(restored.rows).toBe(swapped.rows);
  expect(restored.columns).toEqual([{ value: QUARTER, marked: [0] }]);
});

test('a kept mark on a row the tool block no longer has is dropped, and the rest stay', () => {
  const solOnly: Grid = { ...SETUP, rows: SETUP.rows.slice(0, 1) };

  const restored = restoreGrid(keep(MARKED), solOnly);

  expect(restored.columns.map((column) => column.marked)).toEqual([[0], []]);
  expect(restored.columns[0]?.lyric).toBe('twin');
});

// Four 1/4 notes, the second split in two by the tool, each marked on another row.
const FOUR: Grid = {
  ...SETUP,
  columns: Array.from({ length: 4 }, () => ({ value: QUARTER, marked: [] })),
};
const EIGHTH = makeFraction(1, 8);
const EDITED = gridToSave(
  {
    ...FOUR,
    columns: [
      { value: QUARTER, marked: [0] },
      { value: EIGHTH, marked: [1] },
      { value: EIGHTH, marked: [0, 1] },
      { value: QUARTER, marked: [], lyric: 'star' },
      { value: QUARTER, marked: [1] },
    ],
  },
  FOUR,
  true,
);

function notesOf(grid: Grid) {
  return grid.columns.map(({ value, marked }) => [fractionToText(value), ...marked]);
}

test('a note added by the tool block starts empty, and the kept notes stay as the tool changed them', () => {
  const five: Grid = { ...FOUR, columns: [...FOUR.columns, { value: QUARTER, marked: [] }] };

  const restored = restoreGrid(EDITED, five);

  expect(notesOf(restored)).toEqual([
    ['1/4', 0],
    ['1/8', 1],
    ['1/8', 0, 1],
    ['1/4'],
    ['1/4', 1],
    ['1/4'],
  ]);
  expect(restored.columns[3]?.lyric).toBe('star');
});

test('notes the tool block took away go with their marks', () => {
  const two: Grid = { ...FOUR, columns: FOUR.columns.slice(0, 2) };

  expect(notesOf(restoreGrid(EDITED, two))).toEqual([
    ['1/4', 0],
    ['1/8', 1],
    ['1/8', 0, 1],
  ]);
});

test('a note whose length the tool block changed keeps its marks and words', () => {
  const half = makeFraction(1, 2);
  const longThird: Grid = { ...FOUR, columns: FOUR.columns.with(2, { value: half, marked: [] }) };

  const restored = restoreGrid(EDITED, longThird);

  expect(notesOf(restored)).toEqual([['1/4', 0], ['1/8', 1], ['1/8', 0, 1], ['1/2'], ['1/4', 1]]);
  expect(restored.columns[3]?.lyric).toBe('star');
});

test('two notes the tool joined across a change come back as the tool block has them', () => {
  const joined = gridToSave(
    {
      ...FOUR,
      columns: [
        { value: QUARTER, marked: [0] },
        { value: QUARTER, marked: [1] },
        { value: makeFraction(1, 2), marked: [0] },
      ],
    },
    FOUR,
    true,
  );
  const three: Grid = { ...FOUR, columns: FOUR.columns.slice(0, 3) };

  expect(notesOf(restoreGrid(joined, three))).toEqual([
    ['1/4', 0],
    ['1/4', 1],
    ['1/4', 0],
  ]);
});

test('a cell marked twice in the kept data comes back marked once', () => {
  const kept = keep({ ...SETUP, columns: [{ value: QUARTER, marked: [0, 0] }] });

  expect(restoreGrid(kept, SETUP).columns).toEqual([{ value: QUARTER, marked: [0] }]);
});

test('kept data that is not a grid gives the setup', () => {
  const noColumns = {
    setupValues: ['1/4', '1/4'],
    rows: ['pitch:sol:4', 'drum:snare'],
    hasLyrics: false,
    columns: [],
  };
  const outsideRows = { ...MARKED, columns: [{ value: QUARTER, marked: [2] }] };

  expect(restoreGrid(keep(outsideRows), SETUP)).toBe(SETUP);
  expect(restoreGrid(noColumns, SETUP)).toBe(SETUP);
  expect(restoreGrid('grid', SETUP)).toBe(SETUP);
});

test('rows kept without a tool block are read back, and a part that is not a row is left out', () => {
  const plugins = { hasDrums: true, hasTurtle: true };
  const kept = gridToSave(MARKED, SETUP, false);
  const broken = { ownRows: [{ name: 'music.hertz', slots: { hz: 'loud' } }, 'row'] };

  expect(readOwnRows(kept, plugins)).toEqual(MARKED.rows);
  expect(readOwnRows(broken, plugins)).toBeUndefined();
  expect(readOwnRows(keep(MARKED), plugins)).toBeUndefined();
});
