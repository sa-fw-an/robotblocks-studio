import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { Score, ScorePart, WrittenNote } from '../../score/services';
import { writeLilypond } from '../write-lilypond';

const C_MAJOR = { tonic: { step: 'C', alter: 0 }, mode: 'major', fifths: 0 };
const FOUR_FOUR = { beatsPerBar: 4, beatValue: makeFraction(1, 4) };

function quarter(pitches: WrittenNote['pitches'], extra: Partial<WrittenNote> = {}): WrittenNote {
  const value = makeFraction(1, 4);
  return { pitches, drums: [], value, dots: 0, length: value, isTiedToNext: false, ...extra };
}

function scoreOf(part: Partial<ScorePart>, title = 'Song'): Score {
  const whole: ScorePart = {
    name: '',
    clef: 'treble',
    key: C_MAJOR,
    meter: FOUR_FOUR,
    measures: [],
    ...part,
  };
  return { title, tempo: 90, parts: [whole] };
}

test('pitches use LilyPond names: is for sharp, es for flat, and an octave mark for each octave from C3', () => {
  const notes = [
    quarter([{ step: 'F', alter: 1, octave: 4 }]),
    quarter([{ step: 'B', alter: -1, octave: 2 }]),
    quarter([{ step: 'C', alter: 0, octave: 3 }]),
    quarter([{ step: 'E', alter: -2, octave: 6 }]),
  ];

  const text = writeLilypond(scoreOf({ measures: [{ notes }] }));

  expect(text).toContain("  fis'4 bes,4 c4 eeses'''4 |");
});

test('a chord is written in angle brackets, a tie as ~ and a rest as r', () => {
  const chord = quarter(
    [
      { step: 'C', alter: 0, octave: 4 },
      { step: 'E', alter: 0, octave: 4 },
    ],
    { isTiedToNext: true },
  );

  const text = writeLilypond(scoreOf({ measures: [{ notes: [chord, quarter([])] }] }));

  expect(text).toContain("  <c' e'>4 ~ r4 |");
});

test('a part with no name gets no instrument name, and the title is quoted safely', () => {
  const text = writeLilypond(
    scoreOf({ measures: [{ notes: [quarter([])] }] }, 'My "best" \\ song'),
  );

  expect(text).toContain('  title = "My \\"best\\" \\\\ song"');
  expect(text).toContain('    \\new Staff \\partOne');
});
