import { makeFraction } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { ScoreKey, ScorePart, WrittenNote } from '../../score/services';
import { planWrittenNotes } from '../written-notes';

const C_MAJOR: ScoreKey = { tonic: { step: 'C', alter: 0 }, mode: 'major', fifths: 0 };
const FOUR_FOUR = { beatsPerBar: 4, beatValue: makeFraction(1, 4), top: 4, bottom: 4 };
const QUARTER = makeFraction(1, 4);
const HALF = makeFraction(1, 2);

function note(length: Fraction, extra: Partial<WrittenNote> = {}): WrittenNote {
  const pitches = [{ step: 'C', alter: 0, octave: 5 }];
  return { pitches, drums: [], value: length, dots: 0, length, isTiedToNext: false, ...extra };
}

// The score keeps a tuplet whole in the bar it starts in, so that bar holds all of its notes.
function tupletOf(count: number, length: Fraction, actual: number): WrittenNote[] {
  return Array.from({ length: count }, (_unused, index) => {
    const place = index === 0 ? 'first' : index === count - 1 ? 'last' : 'middle';
    return note(length, { tuplet: { actual, normal: actual - 1, place } });
  });
}

// Three whole notes in the time of two fill bars 1 and 2; five notes of 3/10 fill one and a half bars.
const TWO_BAR_TUPLET = tupletOf(3, makeFraction(2, 3), 3);
const BAR_AND_A_HALF_TUPLET = tupletOf(5, makeFraction(3, 10), 5);

function partOf(bars: WrittenNote[][]): ScorePart {
  const measures = bars.map((notes) => ({ notes }));
  return { name: '', clef: 'treble', key: C_MAJOR, meter: FOUR_FOUR, measures };
}

test('after a tuplet two bars long, the next note is in bar 3', () => {
  const part = partOf([TWO_BAR_TUPLET, [note(makeFraction(1, 1))]]);

  const bars = planWrittenNotes(part).map((planned) => planned.bar);

  expect(bars).toEqual([1, 1, 1, 3]);
});

test('after a tuplet one and a half bars long, the next notes start halfway into bar 2', () => {
  const part = partOf([BAR_AND_A_HALF_TUPLET, [note(QUARTER), note(QUARTER)], [note(QUARTER)]]);

  const after = planWrittenNotes(part).slice(5);

  expect(after.map((planned) => [planned.bar, planned.place])).toEqual([
    [2, HALF],
    [2, makeFraction(3, 4)],
    [3, makeFraction(0, 1)],
  ]);
});

test('a tuplet one and a half bars long from halfway into bar 1 ends with bar 2, so the next note is in bar 3', () => {
  const part = partOf([[note(HALF), ...BAR_AND_A_HALF_TUPLET], [note(QUARTER)]]);

  const last = planWrittenNotes(part).at(-1);

  expect([last?.bar, last?.place]).toEqual([3, makeFraction(0, 1)]);
});

test('a bar cut short by a meter change still counts as one bar', () => {
  const threeFour = { beatsPerBar: 3, beatValue: QUARTER, top: 3, bottom: 4 };
  const part = partOf([[note(QUARTER)], [note(QUARTER, { change: { meter: threeFour } })]]);

  const bars = planWrittenNotes(part).map((planned) => planned.bar);

  expect(bars).toEqual([1, 2]);
});
