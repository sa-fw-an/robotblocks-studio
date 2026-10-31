import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { layOutMeasures } from '../measures';
import type { ScoreMeasure } from '../services';
import type { ScoreEvent } from '../tuplets';

const C4 = { step: 'C', alter: 0, octave: 4 };
const THREE_FOUR = { beatsPerBar: 3, beatValue: makeFraction(1, 4) };

function note(top: number, bottom: number): ScoreEvent {
  return { pitches: [C4], drums: [], length: makeFraction(top, bottom) };
}

function rest(top: number, bottom: number): ScoreEvent {
  return { pitches: [], drums: [], length: makeFraction(top, bottom) };
}

// Each note head as `1/4`, `1/8.`, with `~` when tied and `3:2` when in a tuplet.
function describe(measures: ScoreMeasure[]): string[] {
  return measures.map((measure) =>
    measure.notes
      .map((written) => {
        const tuplet =
          written.tuplet === undefined
            ? ''
            : ` ${String(written.tuplet.actual)}:${String(written.tuplet.normal)}`;
        const sound = written.pitches.length === 0 ? 'r' : 'c';
        return `${sound}1/${String(written.value.bottom)}${'.'.repeat(written.dots)}${written.isTiedToNext ? '~' : ''}${tuplet}`;
      })
      .join(' '),
  );
}

test('a note that crosses a bar line is split there and tied across it', () => {
  const measures = layOutMeasures([note(1, 2), note(1, 2)], THREE_FOUR, undefined);

  expect(describe(measures)).toEqual(['c1/2 c1/4~', 'c1/4']);
});

test('a rest that crosses a bar line is split there but never tied', () => {
  const measures = layOutMeasures([note(1, 2), rest(1, 2)], THREE_FOUR, undefined);

  expect(describe(measures)).toEqual(['c1/2 r1/4', 'r1/4']);
});

test('three 1/12 notes are a triplet of eighths: 3 in the time of 2', () => {
  const measures = layOutMeasures([note(1, 12), note(1, 12), note(1, 12)], THREE_FOUR, undefined);

  expect(describe(measures)).toEqual(['c1/8 3:2 c1/8 3:2 c1/8 3:2']);
});

test('a 1/6 and a 1/12 make one triplet: a quarter and an eighth in the time of a quarter', () => {
  const measures = layOutMeasures([note(1, 6), note(1, 12)], THREE_FOUR, undefined);

  expect(describe(measures)).toEqual(['c1/4 3:2 c1/8 3:2']);
  expect(measures[0]?.notes.map((written) => written.tuplet?.place)).toEqual(['first', 'last']);
});

test('five 1/20 notes are a quintuplet of sixteenths: 5 in the time of 4', () => {
  const measures = layOutMeasures(
    Array.from({ length: 5 }, () => note(1, 20)),
    THREE_FOUR,
    undefined,
  );

  expect(
    describe(measures)[0]
      ?.split(' ')
      .filter((head) => head === '5:4'),
  ).toHaveLength(5);
});

test('a pickup of 1/4 is a short first bar, and bar 1 starts after it', () => {
  const measures = layOutMeasures([note(1, 4), note(3, 4)], THREE_FOUR, makeFraction(1, 4));

  expect(describe(measures)).toEqual(['c1/4', 'c1/2.']);
});

const FOUR_FOUR = { beatsPerBar: 4, beatValue: makeFraction(1, 4) };

test('a rest from beat 2 to the end of a 4/4 bar is a quarter rest and a half rest, so the beats show', () => {
  const measures = layOutMeasures([note(1, 4), rest(3, 4)], FOUR_FOUR, undefined);

  expect(describe(measures)).toEqual(['c1/4 r1/4 r1/2']);
});

test('a rest filling a whole bar of 3/4 is one whole-bar rest', () => {
  const measures = layOutMeasures([rest(3, 4), note(3, 4)], THREE_FOUR, undefined);
  const barRest = measures[0]?.notes[0];

  expect(barRest?.isWholeBarRest).toBe(true);
  expect(barRest?.length).toEqual(makeFraction(3, 4));
});
