import { makeFraction } from '@rbs/plugin-api';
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

test("when the tool block's note values have changed, the kept grid is not used", () => {
  const halves: Grid = { ...SETUP, columns: [{ value: makeFraction(1, 2), marked: [] }] };

  expect(restoreGrid(keep(MARKED), halves)).toBe(halves);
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
