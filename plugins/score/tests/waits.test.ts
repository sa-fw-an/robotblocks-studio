import { makeFraction } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import { makeWaitCounter } from '../waits';

const QUARTER = makeFraction(1, 4);
const NOWHERE = makeFraction(0, 1);

// A 1/4 note of 0.5 seconds, `quarters` into the music.
function quarterAt(at: number, quarters: number) {
  return { at, start: makeFraction(quarters, 4), value: QUARTER, seconds: 0.5 };
}

function restsBefore(notes: Parameters<ReturnType<typeof makeWaitCounter>>[0][]): Fraction[] {
  const blocks = { w1: { name: 'logic.wait', slots: { seconds: 1 } } };
  return notes.map(makeWaitCounter({ ...EMPTY_PROJECT, blocks }, 0));
}

test('a wait in seconds is a rest to the nearest sixteenth, for every note after it', () => {
  expect(restsBefore([quarterAt(0.26, 0), quarterAt(1.76, 1), quarterAt(2.26, 2)])).toEqual([
    makeFraction(1, 8),
    makeFraction(5, 8),
    makeFraction(5, 8),
  ]);
});

test('short waits add up before they are rounded', () => {
  expect(restsBefore([quarterAt(0.05, 0), quarterAt(0.6, 1), quarterAt(1.15, 2)])).toEqual([
    NOWHERE,
    makeFraction(1, 16),
    makeFraction(1, 16),
  ]);
});

test('a rest the music counts, a tempo change in it and a note in seconds are no wait', () => {
  const slower = { ...quarterAt(1.3, 2), seconds: 1 };
  const inSeconds = { at: 2.3, start: makeFraction(3, 4), value: NOWHERE, seconds: 0.3 };
  const after = { ...quarterAt(2.6, 3), seconds: 1 };

  expect(restsBefore([quarterAt(0, 0), slower, inSeconds, after])).toEqual([
    NOWHERE,
    NOWHERE,
    NOWHERE,
    NOWHERE,
  ]);
});
