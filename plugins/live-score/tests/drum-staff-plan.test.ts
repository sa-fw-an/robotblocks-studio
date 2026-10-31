import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { planDrumStaff } from '../drum-staff-plan';
import type { LiveNote } from '../live-score';

function noteOf(drums: string[]): LiveNote {
  return {
    thread: 1,
    instrument: '',
    start: 0,
    length: 0.5,
    wholeNotesPlayed: makeFraction(0, 1),
    noteValue: makeFraction(1, 4),
    block: 'n1',
    pitches: [],
    drums: drums.map((instrument, index) => ({ instrument, block: `d${String(index)}` })),
    bar: 1,
  };
}

const PLACES: Record<string, { shortName: string; step: string; octave: number }> = {
  'drums.snare': { shortName: 'sn', step: 'C', octave: 5 },
  'drums.hi-hat': { shortName: 'hh', step: 'G', octave: 5 },
  'drums.crash': { shortName: 'cymca', step: 'A', octave: 5 },
  'drums.splash': { shortName: 'hh', step: 'G', octave: 5 },
};

function placeDrum(instrument: string) {
  return PLACES[instrument] ?? { shortName: 'bd', step: 'F', octave: 4 };
}

test('each drum sits on the line or space the score service places it on', () => {
  const plan = planDrumStaff([noteOf(['drums.snare', 'drums.kick'])], placeDrum);

  expect(plan?.drums.map(({ step, block }) => [step, block])).toEqual([
    [35, 'd0'],
    [31, 'd1'],
  ]);
});

test('cymbals and hi-hats have a cross head, the splash a diamond, and the rest a round head', () => {
  const drums = ['drums.hi-hat', 'drums.crash', 'drums.splash', 'drums.snare'];
  const plan = planDrumStaff([noteOf(drums)], placeDrum);

  expect(plan?.drums.map(({ shape }) => shape)).toEqual(['cross', 'cross', 'diamond', 'round']);
});

test('a thread that played no drum has no drum staff', () => {
  expect(planDrumStaff([noteOf([])], placeDrum)).toBeUndefined();
});
