import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { Grid } from '../grid';
import { gridToSave, restoreGrid } from '../saved-grid';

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

test('kept cells come back when the same tool block opens the window again', () => {
  expect(restoreGrid(gridToSave('t1', MARKED), 't1', SETUP)).toEqual(MARKED);
});

test('cells kept from another tool block are not used', () => {
  expect(restoreGrid(gridToSave('t2', MARKED), 't1', SETUP)).toBe(SETUP);
});

test('kept cells whose rows no longer match the tool block are not used', () => {
  const otherRows: Grid = { ...MARKED, rows: [...SETUP.rows].reverse() };

  expect(restoreGrid(gridToSave('t1', otherRows), 't1', SETUP)).toBe(SETUP);
});

test('a cell marked twice in the kept data comes back marked once', () => {
  const kept = gridToSave('t1', { ...SETUP, columns: [{ value: QUARTER, marked: [0, 0] }] });

  expect(restoreGrid(kept, 't1', SETUP).columns).toEqual([{ value: QUARTER, marked: [0] }]);
});

test('kept data that is not a grid gives the setup', () => {
  const noColumns = {
    from: 't1',
    rows: ['pitch:sol:4', 'drum:snare'],
    hasLyrics: false,
    columns: [],
  };
  const outsideRows = { ...MARKED, columns: [{ value: QUARTER, marked: [2] }] };

  expect(restoreGrid(gridToSave('t1', outsideRows), 't1', SETUP)).toBe(SETUP);
  expect(restoreGrid(noColumns, 't1', SETUP)).toBe(SETUP);
  expect(restoreGrid('grid', 't1', SETUP)).toBe(SETUP);
});
