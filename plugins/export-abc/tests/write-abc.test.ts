import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { Score, ScoreDrum, ScoreKey, ScorePart, WrittenNote } from '../../score/services';
import { writeAbc } from '../write-abc';

const F_MAJOR: ScoreKey = { tonic: { step: 'F', alter: 0 }, mode: 'major', fifths: -1 };
const FOUR_FOUR = { beatsPerBar: 4, beatValue: makeFraction(1, 4), top: 4, bottom: 4 };

function eighth(pitches: WrittenNote['pitches'], extra: Partial<WrittenNote> = {}): WrittenNote {
  const value = makeFraction(1, 8);
  return { pitches, drums: [], value, dots: 0, length: value, isTiedToNext: false, ...extra };
}

function scoreOf(part: Partial<ScorePart>): Score {
  const whole: ScorePart = {
    name: 'Fox',
    clef: 'treble',
    key: F_MAJOR,
    meter: FOUR_FOUR,
    measures: [],
    ...part,
  };
  return { title: "100% caf\\'e", tempo: 120, parts: [whole], rounded: [] };
}

const B_FLAT = { step: 'B', alter: -1, octave: 4 };
const B_NATURAL = { step: 'B', alter: 0, octave: 4 };

test('the key gives B flat, so only a B natural needs a sign, and it lasts to the bar line', () => {
  const bars = [
    { notes: [eighth([B_FLAT]), eighth([B_NATURAL]), eighth([B_NATURAL])] },
    { notes: [eighth([B_NATURAL])] },
  ];

  const text = writeAbc(scoreOf({ measures: bars }));

  expect(text).toContain('B2 =B2 B2 | =B2 |]');
});

test('notes under one beam have no space between them, but a rest breaks the beam', () => {
  const joined = { canJoinBeam: true as const };
  const notes = [
    eighth([B_FLAT]),
    eighth([B_FLAT], joined),
    eighth([B_FLAT]),
    eighth([], joined),
    eighth([B_FLAT], joined),
  ];

  expect(writeAbc(scoreOf({ measures: [{ notes }] }))).toContain('B2B2 B2 z2 B2 |]');
});

test('a tuplet opens with its counts and a tie is a dash after the note', () => {
  const tuplet = (place: 'first' | 'middle' | 'last') => ({ actual: 3, normal: 2, place });
  const notes = [
    eighth([B_FLAT], { tuplet: tuplet('first') }),
    eighth([B_FLAT], { tuplet: tuplet('middle') }),
    eighth([B_FLAT], { tuplet: tuplet('last'), isTiedToNext: true }),
  ];

  const text = writeAbc(scoreOf({ measures: [{ notes }] }));

  expect(text).toContain('(3:2:3B2 B2 B2-');
});

test('a tie is a dash after the tied note, or inside a chord after the one pitch it holds', () => {
  const D5 = { step: 'D', alter: 0, octave: 5 };
  const F5 = { step: 'F', alter: 0, octave: 5 };
  const single = [eighth([B_FLAT], { isTiedToNext: true }), eighth([B_FLAT])];
  const chords = [eighth([B_FLAT, D5], { tiedPitches: [0] }), eighth([B_FLAT, F5])];

  expect(writeAbc(scoreOf({ measures: [{ notes: single }] }))).toContain('B2- B2');
  expect(writeAbc(scoreOf({ measures: [{ notes: chords }] }))).toContain('[B-d]2 [Bf]2');
});

test('the header names the voice, its clef and the key, and a title cannot start a comment or an accent', () => {
  const text = writeAbc(scoreOf({ measures: [{ notes: [eighth([])] }] }));

  expect(text.split('\n').slice(0, 6)).toEqual([
    'X:1',
    "T:100％ caf＼'e",
    'L:1/16',
    'Q:1/4=120',
    'V:1 clef=treble name="Fox"',
    'K:F',
  ]);
});

const GONG: ScoreDrum = {
  instrument: 'drums.gong',
  name: 'gong',
  lilypondName: 'hiwoodblock',
  step: 'B',
  octave: 4,
  head: 'normal',
  staff: 'line',
  midiKey: 52,
};

test("a whole-bar rest is ABC's Z, one bar long in any meter", () => {
  const barRest = eighth([], { value: makeFraction(1, 1), length: makeFraction(1, 1) });

  const text = writeAbc(scoreOf({ measures: [{ notes: [{ ...barRest, isWholeBarRest: true }] }] }));

  expect(text).toContain('Z |]');
});

test('a percussion line has one staff line and names its sound above the note where it changes', () => {
  const notes = [
    eighth([], { drums: [GONG], soundNames: ['gong'] }),
    eighth([], { drums: [GONG] }),
  ];

  const text = writeAbc(scoreOf({ clef: 'percussion-line', measures: [{ notes }] }));

  expect(text).toContain('V:1 clef=perc stafflines=1 name="Fox"');
  expect(text).toContain('"^gong"B2 B2');
});
