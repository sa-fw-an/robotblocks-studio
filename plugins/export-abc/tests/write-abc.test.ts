import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type {
  Score,
  ScoreDrum,
  ScoreKey,
  ScoreMeter,
  ScorePart,
  WrittenNote,
} from '../../score/services';
import { writeAbc } from '../write-abc';

const F_MAJOR: ScoreKey = { tonic: { step: 'F', alter: 0 }, mode: 'major', fifths: -1 };
const FOUR_FOUR = { beatsPerBar: 4, beatValue: makeFraction(1, 4) };

function eighth(pitches: WrittenNote['pitches'], extra: Partial<WrittenNote> = {}): WrittenNote {
  const value = makeFraction(1, 8);
  return { pitches, drums: [], value, dots: 0, length: value, isTiedToNext: false, ...extra };
}

// A plugin's tests may not use the score plugin's code, so its meter rule stands in here.
const meterNumbers = (meter: ScoreMeter) => ({
  top: meter.beatsPerBar * meter.beatValue.top,
  bottom: meter.beatValue.bottom,
});

function scoreOf(part: Partial<ScorePart>): Score {
  const whole: ScorePart = {
    name: 'Fox',
    clef: 'treble',
    key: F_MAJOR,
    meter: FOUR_FOUR,
    measures: [],
    ...part,
  };
  return { title: '100% fun', tempo: 120, parts: [whole], rounded: [] };
}

const B_FLAT = { step: 'B', alter: -1, octave: 4 };
const B_NATURAL = { step: 'B', alter: 0, octave: 4 };

test('the key gives B flat, so only a B natural needs a sign, and it lasts to the bar line', () => {
  const bars = [
    { notes: [eighth([B_FLAT]), eighth([B_NATURAL]), eighth([B_NATURAL])] },
    { notes: [eighth([B_NATURAL])] },
  ];

  const text = writeAbc(scoreOf({ measures: bars }), meterNumbers);

  expect(text).toContain('B2 =B2 B2 | =B2 |]');
});

test('a tuplet opens with its counts and a tie is a dash after the note', () => {
  const tuplet = (place: 'first' | 'middle' | 'last') => ({ actual: 3, normal: 2, place });
  const notes = [
    eighth([B_FLAT], { tuplet: tuplet('first') }),
    eighth([B_FLAT], { tuplet: tuplet('middle') }),
    eighth([B_FLAT], { tuplet: tuplet('last'), isTiedToNext: true }),
  ];

  const text = writeAbc(scoreOf({ measures: [{ notes }] }), meterNumbers);

  expect(text).toContain('(3:2:3B2 B2 B2-');
});

test('a pitch two chords share is tied in the ABC file and the others are not', () => {
  const D5 = { step: 'D', alter: 0, octave: 5 };
  const F5 = { step: 'F', alter: 0, octave: 5 };
  const notes = [eighth([B_FLAT, D5], { tiedPitches: [0] }), eighth([B_FLAT, F5])];

  const text = writeAbc(scoreOf({ measures: [{ notes }] }), meterNumbers);

  expect(text).toContain('[B-d]2 [Bf]2');
});

test('a single pitch tied on its own to a chord is tied after its length', () => {
  const notes = [eighth([B_FLAT], { tiedPitches: [0] }), eighth([B_FLAT])];

  const text = writeAbc(scoreOf({ measures: [{ notes }] }), meterNumbers);

  expect(text).toContain('B2- B2');
});

test('the header names the voice, its clef and the key, and % in a title cannot start a comment', () => {
  const text = writeAbc(scoreOf({ measures: [{ notes: [eighth([])] }] }), meterNumbers);

  expect(text.split('\n').slice(0, 6)).toEqual([
    'X:1',
    'T:100％ fun',
    'L:1/16',
    'Q:1/4=120',
    'V:1 clef=treble name="Fox"',
    'K:F',
  ]);
});

test('a backslash in a title cannot start an ABC accent', () => {
  const text = writeAbc({ ...scoreOf({}), title: "caf\\'e" }, meterNumbers);

  expect(text).toContain("T:caf＼'e");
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

  const text = writeAbc(
    scoreOf({ measures: [{ notes: [{ ...barRest, isWholeBarRest: true }] }] }),
    meterNumbers,
  );

  expect(text).toContain('Z |]');
});

test('a percussion line has one staff line and names its sound above the note where it changes', () => {
  const notes = [
    eighth([], { drums: [GONG], soundNames: ['gong'] }),
    eighth([], { drums: [GONG] }),
  ];

  const text = writeAbc(scoreOf({ clef: 'percussion-line', measures: [{ notes }] }), meterNumbers);

  expect(text).toContain('V:1 clef=perc stafflines=1 name="Fox"');
  expect(text).toContain('"^gong"B2 B2');
});
