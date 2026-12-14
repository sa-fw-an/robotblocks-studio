import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { Ruler } from '../rulers';
import { restoreRulers, rulersToSave } from '../saved-rulers';

const SETUP: Ruler[] = [
  { sound: 'drums.snare', cells: [{ value: makeFraction(1, 1), isRest: false }] },
];
const SPLIT: Ruler[] = [
  {
    sound: 'drums.snare',
    cells: [
      { value: makeFraction(1, 2), isRest: false },
      { value: makeFraction(1, 2), isRest: true },
    ],
  },
];

test('kept rulers come back when the same tool block opens the window again', () => {
  expect(restoreRulers(rulersToSave('b1', SPLIT), 'b1', SETUP)).toEqual(SPLIT);
});

test('rulers kept from another tool block are not used', () => {
  expect(restoreRulers(rulersToSave('b2', SPLIT), 'b1', SETUP)).toBe(SETUP);
});

test('kept rulers whose drums no longer match the tool block are not used', () => {
  const kick = [{ ...SETUP[0], sound: 'drums.kick', cells: SPLIT[0]?.cells ?? [] }];

  expect(restoreRulers(rulersToSave('b1', kick), 'b1', SETUP)).toBe(SETUP);
});

test('kept data that is not rulers gives the setup', () => {
  expect(
    restoreRulers({ from: 'b1', rulers: [{ sound: 'drums.snare', cells: [] }] }, 'b1', SETUP),
  ).toBe(SETUP);
  expect(restoreRulers('rulers', 'b1', SETUP)).toBe(SETUP);
});
