import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { Grid } from '../grid';
import { gridToSave, restoreGrid } from '../saved-grid';
import type { GridPlace } from '../saved-grid';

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
const T1: GridPlace = { project: 'p1', from: 't1' };
const T2: GridPlace = { project: 'p1', from: 't2' };

function keep(place: GridPlace, grid: Grid) {
  return gridToSave(undefined, place, grid, SETUP);
}

test('kept cells come back when the same tool block opens the window again', () => {
  expect(restoreGrid(keep(T1, MARKED), T1, SETUP)).toEqual(MARKED);
});

test('cells kept from another tool block are not used', () => {
  expect(restoreGrid(keep(T2, MARKED), T1, SETUP)).toBe(SETUP);
});

test('each tool block keeps its own grid, so opening another one does not lose it', () => {
  const both = gridToSave(keep(T1, MARKED), T2, SETUP, SETUP);

  expect(restoreGrid(both, T1, SETUP)).toEqual(MARKED);
});

test('a tool block with the same name in another project does not get the grid', () => {
  expect(restoreGrid(keep(T1, MARKED), { project: 'p2', from: 't1' }, SETUP)).toBe(SETUP);
});

test('only the newest 20 grids are kept', () => {
  let saved = keep({ project: 'p1', from: 'b0' }, MARKED);
  for (let block = 1; block <= 20; block += 1) {
    saved = gridToSave(saved, { project: 'p1', from: `b${block}` }, MARKED, SETUP);
  }

  expect(restoreGrid(saved, { project: 'p1', from: 'b0' }, SETUP)).toBe(SETUP);
  expect(restoreGrid(saved, { project: 'p1', from: 'b1' }, SETUP)).toEqual(MARKED);
});

test("when the tool block's rows have moved, the kept marks stay on their rows", () => {
  const swapped: Grid = { ...SETUP, rows: [...SETUP.rows].reverse() };
  const marked: Grid = { ...MARKED, columns: [{ value: QUARTER, marked: [1] }] };

  const restored = restoreGrid(keep(T1, marked), T1, swapped);

  expect(restored.rows).toBe(swapped.rows);
  expect(restored.columns).toEqual([{ value: QUARTER, marked: [0] }]);
});

test('a kept mark on a row the tool block no longer has is dropped, and the rest stay', () => {
  const solOnly: Grid = { ...SETUP, rows: SETUP.rows.slice(0, 1) };

  const restored = restoreGrid(keep(T1, MARKED), T1, solOnly);

  expect(restored.columns.map((column) => column.marked)).toEqual([[0], []]);
  expect(restored.columns[0]?.lyric).toBe('twin');
});

test("when the tool block's note values have changed, the kept grid is not used", () => {
  const halves: Grid = { ...SETUP, columns: [{ value: makeFraction(1, 2), marked: [] }] };

  expect(restoreGrid(keep(T1, MARKED), T1, halves)).toBe(halves);
});

test('a cell marked twice in the kept data comes back marked once', () => {
  const kept = keep(T1, { ...SETUP, columns: [{ value: QUARTER, marked: [0, 0] }] });

  expect(restoreGrid(kept, T1, SETUP).columns).toEqual([{ value: QUARTER, marked: [0] }]);
});

test('kept data that is not a grid gives the setup', () => {
  const noColumns = {
    ...T1,
    setupValues: ['1/4', '1/4'],
    rows: ['pitch:sol:4', 'drum:snare'],
    hasLyrics: false,
    columns: [],
  };
  const outsideRows = { ...MARKED, columns: [{ value: QUARTER, marked: [2] }] };

  expect(restoreGrid(keep(T1, outsideRows), T1, SETUP)).toBe(SETUP);
  expect(restoreGrid([noColumns], T1, SETUP)).toBe(SETUP);
  expect(restoreGrid('grid', T1, SETUP)).toBe(SETUP);
});
