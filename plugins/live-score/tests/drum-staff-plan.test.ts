import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { planDrumStaff } from '../drum-staff-plan';
import type { LiveNote } from '../live-score';
import { scoreDrumAt } from './score-drums';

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

const PLACES = [
  scoreDrumAt('drums.snare', 'C5'),
  scoreDrumAt('drums.hi-hat', 'G5', 'x'),
  scoreDrumAt('drums.cow-bell', 'E5', 'triangle'),
  scoreDrumAt('drums.splash', 'B5', 'diamond'),
];

function placeDrum(instrument: string) {
  return PLACES.find((place) => place.instrument === instrument) ?? scoreDrumAt(instrument, 'F4');
}

test('each drum sits on the line or space the score service places it on', () => {
  const plan = planDrumStaff([noteOf(['drums.snare', 'drums.kick'])], placeDrum);

  expect(plan?.drums.map(({ step, block }) => [step, block])).toEqual([
    [35, 'd0'],
    [31, 'd1'],
  ]);
});

test('each drum has the head the score service gives it: ×, triangle, diamond or round', () => {
  const drums = ['drums.hi-hat', 'drums.cow-bell', 'drums.splash', 'drums.snare'];
  const plan = planDrumStaff([noteOf(drums)], placeDrum);

  expect(plan?.drums.map(({ head }) => head)).toEqual(['x', 'triangle', 'diamond', 'normal']);
});

test('a thread that played no drum has no drum staff', () => {
  expect(planDrumStaff([noteOf([])], placeDrum)).toBeUndefined();
});
