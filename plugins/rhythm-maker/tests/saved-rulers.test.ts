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

test('kept rulers come back when the window opens again', () => {
  expect(restoreRulers(rulersToSave(SPLIT), SETUP)).toEqual(SPLIT);
});

test('kept rulers whose drums no longer match the tool block are not used', () => {
  const kick = [{ ...SETUP[0], sound: 'drums.kick', cells: SPLIT[0]?.cells ?? [] }];

  expect(restoreRulers(rulersToSave(kick), SETUP)).toBe(SETUP);
});

test('kept data that is not rulers gives the setup', () => {
  expect(restoreRulers({ rulers: [{ sound: 'drums.snare', cells: [] }] }, SETUP)).toBe(SETUP);
  expect(restoreRulers('rulers', SETUP)).toBe(SETUP);
});
