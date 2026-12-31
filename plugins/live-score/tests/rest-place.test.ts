import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { ScoreKey, WrittenNote } from '../../score/services';
import { restPlace } from '../rest-place';
import { stepY } from '../staff-layout';
import { planWrittenStaff } from '../written-staff-plan';

const C_MAJOR: ScoreKey = { tonic: { step: 'C', alter: 0 }, mode: 'major', fifths: 0 };
const FOUR_FOUR = { beatsPerBar: 4, beatValue: makeFraction(1, 4), top: 4, bottom: 4 };
const D5 = 36;
const B4 = 34;
const F3 = 24;

function rest(bottom: number): WrittenNote {
  const value = makeFraction(1, bottom);
  return { pitches: [], drums: [], value, dots: 0, length: value, isTiedToNext: false };
}

const C3: WrittenNote = { ...rest(1), pitches: [{ step: 'C', alter: 0, octave: 3 }] };

// The place of the last rest in these bars, and the staff it is on.
function placeOfLast(notes: WrittenNote[], barBefore: WrittenNote[] = []) {
  const part = { name: '', clef: 'treble' as const, key: C_MAJOR, meter: FOUR_FOUR };
  const measures = barBefore.length === 0 ? [{ notes }] : [{ notes: barBefore }, { notes }];
  const plan = planWrittenStaff({ ...part, measures }, 'pitch', 90);
  const last = plan.notes.at(-1);
  if (last === undefined) throw new Error('The plan has no notes');
  return { place: restPlace(last, plan), range: plan.range };
}

test('a whole rest hangs from the fourth line', () => {
  const { place, range } = placeOfLast([rest(1)]);

  expect(place).toMatchObject({ figure: 'whole', y: stepY(range, D5) });
});

test('a half rest sits on the middle line', () => {
  const { place, range } = placeOfLast([rest(2), rest(2)]);

  expect(place).toMatchObject({ figure: 'half', y: stepY(range, B4) });
});

test('quarter and eighth rests are centred on the middle line, an eighth with one flag', () => {
  const quarter = placeOfLast([rest(4)]);
  const eighth = placeOfLast([rest(2), rest(4), rest(8), rest(8)]);

  expect(quarter.place).toMatchObject({ figure: 'flagged', flags: 0, y: stepY(quarter.range, B4) });
  expect(eighth.place).toMatchObject({ figure: 'flagged', flags: 1, y: stepY(eighth.range, B4) });
});

test('on a bass staff a whole rest hangs from its fourth line, F3', () => {
  const { place, range } = placeOfLast([rest(1)], [C3]);

  expect(place).toMatchObject({ figure: 'whole', y: stepY(range, F3) });
});
