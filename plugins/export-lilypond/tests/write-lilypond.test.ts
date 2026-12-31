import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { Score, ScoreDrum, ScoreMeter, ScorePart, WrittenNote } from '../../score/services';
import { writeLilypond } from '../write-lilypond';
import { DEFAULT_OPTIONS } from './default-options';

const C_MAJOR = { tonic: { step: 'C', alter: 0 }, mode: 'major', fifths: 0 };
const FOUR_FOUR = { beatsPerBar: 4, beatValue: makeFraction(1, 4) };

function quarter(pitches: WrittenNote['pitches'], extra: Partial<WrittenNote> = {}): WrittenNote {
  const value = makeFraction(1, 4);
  return { pitches, drums: [], value, dots: 0, length: value, isTiedToNext: false, ...extra };
}

// A plugin's tests may not use the score plugin's code, so its meter rule stands in here.
const meterNumbers = (meter: ScoreMeter) => ({
  top: meter.beatsPerBar * meter.beatValue.top,
  bottom: meter.beatValue.bottom,
});

function scoreOf(part: Partial<ScorePart>, title = 'Song'): Score {
  const whole: ScorePart = {
    name: '',
    clef: 'treble',
    key: C_MAJOR,
    meter: FOUR_FOUR,
    measures: [],
    ...part,
  };
  return { title, tempo: 90, parts: [whole], rounded: [] };
}

test('pitches use LilyPond names: is for sharp, es for flat, and an octave mark for each octave from C3', () => {
  const notes = [
    quarter([{ step: 'F', alter: 1, octave: 4 }]),
    quarter([{ step: 'B', alter: -1, octave: 2 }]),
    quarter([{ step: 'C', alter: 0, octave: 3 }]),
    quarter([{ step: 'E', alter: -2, octave: 6 }]),
  ];

  const text = writeLilypond(scoreOf({ measures: [{ notes }] }), meterNumbers, DEFAULT_OPTIONS);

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

  const text = writeLilypond(
    scoreOf({ measures: [{ notes: [chord, quarter([])] }] }),
    meterNumbers,
    DEFAULT_OPTIONS,
  );

  expect(text).toContain("  <c' e'>4 ~ r4 |");
});

test('a pitch two chords share is tied in the LilyPond file and the others are not', () => {
  const [C4, E4, G4] = [
    { step: 'C', alter: 0, octave: 4 },
    { step: 'E', alter: 0, octave: 4 },
    { step: 'G', alter: 0, octave: 4 },
  ];
  const notes = [quarter([C4, E4, G4], { tiedPitches: [0] }), quarter([C4, E4])];

  const text = writeLilypond(scoreOf({ measures: [{ notes }] }), meterNumbers, DEFAULT_OPTIONS);

  expect(text).toContain("  <c'~ e' g'>4 <c' e'>4 |");
});

test('a single tied pitch is tied after its length', () => {
  const C4 = { step: 'C', alter: 0, octave: 4 };
  const notes = [quarter([C4], { isTiedToNext: true }), quarter([C4])];

  const text = writeLilypond(scoreOf({ measures: [{ notes }] }), meterNumbers, DEFAULT_OPTIONS);

  expect(text).toContain("  c'4 ~ c'4 |");
});

test('a part with no name gets no instrument name, and the title is quoted safely', () => {
  const text = writeLilypond(
    scoreOf({ measures: [{ notes: [quarter([])] }] }, 'My "best" \\ song'),
    meterNumbers,
    DEFAULT_OPTIONS,
  );

  expect(text).toContain('  title = "My \\"best\\" \\\\ song"');
  expect(text).toContain('    \\new Staff { \\clef "treble" \\partOne }');
});

test("a whole-bar rest is LilyPond's R, as long as the bar", () => {
  const barRest = quarter([], { value: makeFraction(1, 1), length: makeFraction(3, 4) });

  const text = writeLilypond(
    scoreOf({ measures: [{ notes: [{ ...barRest, isWholeBarRest: true }] }] }),
    meterNumbers,
    DEFAULT_OPTIONS,
  );

  expect(text).toContain('  R1*3/4 |');
});

const C5 = { step: 'C', alter: 0, octave: 5 };

test('a bar a meter change cuts short says how long it is, so the later bar lines are right', () => {
  const change = { meter: { beatsPerBar: 3, beatValue: makeFraction(1, 4) } };
  const measures = [
    { notes: [quarter([C5]), quarter([C5])], isCutShort: true },
    { notes: [quarter([C5], { change })] },
  ];

  const text = writeLilypond(scoreOf({ measures }), meterNumbers, DEFAULT_OPTIONS);

  expect(text).toContain("  \\partial 1*1/2 c''4 c''4 |\n  \\time 3/4 c''4 |");
});

test('a pickup of one triplet eighth is a length LilyPond can read', () => {
  const pickup = makeFraction(1, 12);

  const text = writeLilypond(
    scoreOf({ pickup, measures: [{ notes: [quarter([C5])] }] }),
    meterNumbers,
    DEFAULT_OPTIONS,
  );

  expect(text).toContain('  \\partial 1*1/12\n');
});

test('a pickup a meter change cuts short is written once, as long as it is', () => {
  const measures = [{ notes: [quarter([C5])], isCutShort: true }];

  const text = writeLilypond(
    scoreOf({ pickup: makeFraction(1, 2), measures }),
    meterNumbers,
    DEFAULT_OPTIONS,
  );

  expect(text.match(/\\partial \S+/g)).toEqual(['\\partial 1*1/4']);
});

const SNARE: ScoreDrum = {
  instrument: 'drums.snare',
  name: 'snare drum',
  lilypondName: 'snare',
  step: 'C',
  octave: 5,
  head: 'normal',
  staff: 'kit',
  midiKey: 38,
};
const HI_HAT: ScoreDrum = { ...SNARE, lilypondName: 'hihat', step: 'G', head: 'x' };
const GONG: ScoreDrum = {
  ...SNARE,
  name: 'gong',
  lilypondName: 'hiwoodblock',
  step: 'B',
  octave: 4,
  staff: 'line',
};

test('a drum part brings its own drum key: each drum with its head and place from the middle line', () => {
  const notes = [quarter([], { drums: [SNARE, HI_HAT] })];

  const text = writeLilypond(
    scoreOf({ clef: 'percussion', measures: [{ notes }] }),
    meterNumbers,
    DEFAULT_OPTIONS,
  );

  expect(text).toContain('  <snare hihat>4 |');
  expect(text).toContain(
    "    \\new DrumStaff \\with { drumStyleTable = #(alist->hash-table '((snare default #f 1) (hihat cross #f 5))) } \\partOne",
  );
});

test('a percussion line has one staff line and names its sound above the note where it changes', () => {
  const notes = [
    quarter([], { drums: [GONG], soundNames: ['gong'] }),
    quarter([], { drums: [GONG] }),
  ];

  const text = writeLilypond(
    scoreOf({ clef: 'percussion-line', measures: [{ notes }] }),
    meterNumbers,
    DEFAULT_OPTIONS,
  );

  expect(text).toContain('  hiwoodblock4^\\markup \\small "gong" hiwoodblock4 |');
  expect(text).toContain('\\override StaffSymbol.line-count = #1');
});
