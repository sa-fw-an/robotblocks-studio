import { makeFraction } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { ScoreMeter } from '../services';
import { cutAtBars, haveSameBars } from '../shared-bars';
import type { BarPlan } from '../shared-bars';
import type { ScoreEvent } from '../tuplets';

const START = makeFraction(0, 1);
const inBeats = (beatsPerBar: number): ScoreMeter => ({
  beatsPerBar,
  beatValue: makeFraction(1, 4),
});

function planIn(beatsPerBar: number, end: Fraction, change?: { at: Fraction; beats: number }) {
  const meters = [{ place: START, meter: inBeats(beatsPerBar) }];
  if (change !== undefined) meters.push({ place: change.at, meter: inBeats(change.beats) });
  const plan: BarPlan = { meters, pickup: undefined, end };
  return plan;
}

function lasting(top: number, bottom: number): ScoreEvent {
  const pitches = [{ step: 'C', alter: 0, octave: 4 }];
  return { pitches, drums: [], length: makeFraction(top, bottom) };
}

test('bars are the same until one part ends, whatever the longer part changes to after it', () => {
  const change = { at: makeFraction(2, 1), beats: 3 };
  const long = planIn(4, makeFraction(4, 1), change);

  expect(haveSameBars([long, planIn(4, makeFraction(2, 1))])).toBe(true);
  expect(haveSameBars([long, planIn(4, makeFraction(3, 1))])).toBe(false);
  expect(haveSameBars([long, { ...long, pickup: makeFraction(1, 4) }])).toBe(false);
});

test('a note over the bar lines is cut into tied pieces, and the new meter goes on the piece it starts', () => {
  const plan = planIn(3, makeFraction(2, 1), { at: makeFraction(1, 1), beats: 2 });
  const words = { verse: 1, text: 'la', syllable: 'single' as const };
  const slur = { slur: 'end' as const, isStaccato: true };

  const pieces = cutAtBars([{ ...lasting(5, 4), lyrics: [words], marks: slur }], plan);

  expect(pieces.map((piece) => [piece.length, piece.isTiedToNext, piece.change?.meter])).toEqual([
    [makeFraction(3, 4), true, undefined],
    [makeFraction(1, 4), true, undefined],
    [makeFraction(1, 4), false, inBeats(2)],
  ]);
  expect(pieces.map(({ lyrics, marks }) => [lyrics?.length, marks])).toEqual([
    [1, { isStaccato: true }],
    [undefined, undefined],
    [undefined, { slur: 'end' }],
  ]);
});

test('a note tied to the next one keeps that tie on its last piece', () => {
  const plan = planIn(2, makeFraction(1, 1));

  const pieces = cutAtBars([{ ...lasting(3, 4), isTiedToNext: true }, lasting(1, 4)], plan);

  expect(pieces.map((piece) => piece.isTiedToNext)).toEqual([true, true, false]);
});

test('a tuplet over a bar line is cut there', () => {
  const triplet = [lasting(1, 6), lasting(1, 6), lasting(1, 6)];

  const pieces = cutAtBars([lasting(1, 2), ...triplet], planIn(3, makeFraction(1, 1)));

  expect(pieces.map((piece) => [piece.length, piece.isBarStart])).toEqual([
    [makeFraction(1, 2), false],
    [makeFraction(1, 6), false],
    [makeFraction(1, 12), false],
    [makeFraction(1, 12), true],
    [makeFraction(1, 6), false],
  ]);
});
