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

test('when the tool block has another drum, only its ruler starts whole', () => {
  const kick = { sound: 'drums.kick', cells: SPLIT[0]?.cells ?? [] };
  const bell = { sound: 'drums.ride-bell', cells: SETUP[0]?.cells ?? [] };

  const restored = restoreRulers(rulersToSave([kick, ...SPLIT]), [bell, ...SETUP]);

  expect(restored).toEqual([bell, ...SPLIT]);
});

test('kept data that is not rulers gives the setup', () => {
  expect(restoreRulers({ rulers: [{ sound: 'drums.snare', cells: [] }] }, SETUP)).toEqual(SETUP);
  expect(restoreRulers('rulers', SETUP)).toBe(SETUP);
});
