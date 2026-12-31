import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { canWriteMeter, layOutMeasures, scoreMeter } from '../measures';
import type { ScoreMeasure } from '../services';
import type { ScoreEvent } from '../tuplets';

const C4 = { step: 'C', alter: 0, octave: 4 };
const THREE_FOUR = scoreMeter({ beatsPerBar: 3, beatValue: makeFraction(1, 4) });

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

test('a meter change inside an unfinished tuplet still starts a new bar', () => {
  const change = { meter: THREE_FOUR };
  const events = [note(1, 12), note(1, 12), { ...note(1, 12), change }, note(1, 12), note(1, 12)];

  const measures = layOutMeasures(events, FOUR_FOUR, undefined);

  expect(measures.map((measure) => measure.notes.length)).toEqual([2, 3]);
});

test('a bar a meter change cuts short says so, and a full one does not', () => {
  const toThreeFour = { ...note(3, 4), change: { meter: THREE_FOUR } };

  const cut = layOutMeasures([note(1, 1), note(1, 4), toThreeFour], FOUR_FOUR, undefined);
  const full = layOutMeasures([note(1, 1), toThreeFour], FOUR_FOUR, undefined);

  expect(cut.map((measure) => measure.isCutShort)).toEqual([undefined, true, undefined]);
  expect(full.map((measure) => measure.isCutShort)).toEqual([undefined, undefined]);
});

test('a pickup of 1/4 is a short first bar, and bar 1 starts after it', () => {
  const measures = layOutMeasures([note(1, 4), note(3, 4)], THREE_FOUR, makeFraction(1, 4));

  expect(describe(measures)).toEqual(['c1/4', 'c1/2.']);
});

const FOUR_FOUR = scoreMeter({ beatsPerBar: 4, beatValue: makeFraction(1, 4) });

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

const SIX_EIGHT = scoreMeter({ beatsPerBar: 6, beatValue: makeFraction(1, 8) });
const TWELVE_EIGHT = scoreMeter({ beatsPerBar: 12, beatValue: makeFraction(1, 8) });

test('a rest of a whole beat in 6/8 is one dotted quarter rest', () => {
  const measures = layOutMeasures([note(3, 8), rest(3, 8)], SIX_EIGHT, undefined);

  expect(describe(measures)).toEqual(['c1/4. r1/4.']);
});

test('a rest of the last two eighths of a 6/8 beat is two eighth rests, so the beat shows', () => {
  const measures = layOutMeasures([note(1, 8), rest(1, 4), note(3, 8)], SIX_EIGHT, undefined);

  expect(describe(measures)).toEqual(['c1/8 r1/8 r1/8 c1/4.']);
});

test('a rest of the first two eighths of a 6/8 beat is one quarter rest', () => {
  const measures = layOutMeasures([rest(1, 4), note(1, 8), note(3, 8)], SIX_EIGHT, undefined);

  expect(describe(measures)).toEqual(['r1/4 c1/8 c1/4.']);
});

test('a rest from the second eighth of 6/8 to the end of the bar fills its beat, then rests a dotted quarter', () => {
  const measures = layOutMeasures([note(1, 8), rest(5, 8)], SIX_EIGHT, undefined);

  expect(describe(measures)).toEqual(['c1/8 r1/8 r1/8 r1/4.']);
});

test('a rest of the second half of a 12/8 bar is one dotted half rest', () => {
  const measures = layOutMeasures([note(3, 4), rest(3, 4)], TWELVE_EIGHT, undefined);

  expect(describe(measures)).toEqual(['c1/2. r1/2.']);
});

test('a rest of beats 2 and 3 of 12/8 is two dotted quarter rests, not one across the middle', () => {
  const measures = layOutMeasures([note(3, 8), rest(3, 4), note(3, 8)], TWELVE_EIGHT, undefined);

  expect(describe(measures)).toEqual(['c1/4. r1/4. r1/4. c1/4.']);
});

test('a note as long as a slip of the finger makes is written for 1000 whole notes only', () => {
  const measures = layOutMeasures([note(1_000_000_000, 1)], THREE_FOUR, undefined);

  // 1000 whole notes in bars of 3/4.
  expect(measures).toHaveLength(1334);
});

test('a meter that sheet music can not show is told apart', () => {
  expect(canWriteMeter(THREE_FOUR)).toBe(true);
  expect(canWriteMeter({ beatsPerBar: 2, beatValue: makeFraction(3, 8) })).toBe(true);
  expect(canWriteMeter({ beatsPerBar: 7, beatValue: makeFraction(1, 997) })).toBe(false);
  expect(canWriteMeter({ beatsPerBar: 1, beatValue: makeFraction(1, 1024) })).toBe(false);
  expect(canWriteMeter({ beatsPerBar: 1_000_000, beatValue: makeFraction(1, 4) })).toBe(false);
});
