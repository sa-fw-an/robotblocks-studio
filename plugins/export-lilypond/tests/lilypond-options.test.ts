import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { Score, ScoreDrum, ScoreMeter, ScorePart, WrittenNote } from '../../score/services';
import { writeLilypond } from '../write-lilypond';
import { DEFAULT_OPTIONS } from './default-options';

const QUARTER = makeFraction(1, 4);
const C4 = { step: 'C', alter: 0, octave: 4 };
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

// A plugin's tests may not use the score plugin's code, so its meter rule stands in here.
const meterNumbers = (meter: ScoreMeter) => ({
  top: meter.beatsPerBar * meter.beatValue.top,
  bottom: meter.beatValue.bottom,
});

function quarter(extra: Partial<WrittenNote>): WrittenNote {
  return {
    pitches: [],
    drums: [],
    value: QUARTER,
    dots: 0,
    length: QUARTER,
    isTiedToNext: false,
    ...extra,
  };
}

function part(clef: ScorePart['clef'], note: WrittenNote): ScorePart {
  const key = { tonic: { step: 'C', alter: 0 }, mode: 'major', fifths: 0 };
  const meter = { beatsPerBar: 4, beatValue: QUARTER };
  return { name: '', clef, key, meter, measures: [{ notes: [note] }] };
}

const SCORE: Score = {
  title: 'Song',
  tempo: 90,
  parts: [
    part('treble', quarter({ pitches: [C4] })),
    part('percussion', quarter({ drums: [SNARE] })),
  ],
  rounded: [],
};

test('with the default options the file has MIDI, no composer and no tablature', () => {
  const text = writeLilypond(SCORE, meterNumbers, DEFAULT_OPTIONS);

  expect(text).toContain('  \\midi { }');
  expect(text).not.toContain('composer');
  expect(text).not.toContain('TabStaff');
});

test('an author is written as the composer, quoted safely', () => {
  const text = writeLilypond(SCORE, meterNumbers, { ...DEFAULT_OPTIONS, author: 'Ana "A" Ruiz' });

  expect(text).toContain('  composer = "Ana \\"A\\" Ruiz"');
});

test('with MIDI turned off the score has no midi block', () => {
  const text = writeLilypond(SCORE, meterNumbers, { ...DEFAULT_OPTIONS, includesMidi: false });

  expect(text).not.toContain('\\midi');
  expect(text).toContain('  \\layout { }\n}');
});

test('guitar tablature adds a tab staff with a voice for each pitch part and none for drums', () => {
  const text = writeLilypond(SCORE, meterNumbers, { ...DEFAULT_OPTIONS, includesTablature: true });

  expect(text).toContain(
    [
      '    \\new TabStaff = "guitar tab" <<',
      '      \\clef moderntab',
      '      \\context TabVoice = "partOne" \\partOne',
      '    >>',
    ].join('\n'),
  );
  expect(text).not.toContain('TabVoice = "partTwo"');
});

test('the clef is set on the staff, so the tab staff keeps its own clef', () => {
  const text = writeLilypond(SCORE, meterNumbers, { ...DEFAULT_OPTIONS, includesTablature: true });

  expect(text).toContain('    \\new Staff { \\clef "treble" \\partOne }');
  expect(text).not.toMatch(/partOne = \{\n {2}\\clef/);
});

test('a dedication and a copyright are written in the header, quoted safely', () => {
  const options = { ...DEFAULT_OPTIONS, dedication: 'For Mia', copyright: '© 2026 "Ana"' };

  const text = writeLilypond(SCORE, meterNumbers, options);

  expect(text).toContain('  dedication = "For Mia"');
  expect(text).toContain('  copyright = "© 2026 \\"Ana\\""');
});

test('a tagline replaces the usual footer line, and an empty one keeps the usual line', () => {
  const own = writeLilypond(SCORE, meterNumbers, { ...DEFAULT_OPTIONS, tagline: 'Class 4B' });
  const usual = writeLilypond(SCORE, meterNumbers, DEFAULT_OPTIONS);

  expect(own).toContain('  tagline = "Class 4B"');
  expect(usual).toContain('  tagline = "Made with RobotBlocks Studio"');
  expect(usual).not.toContain('dedication');
  expect(usual).not.toContain('copyright');
});

test('a title from Settings is written in the header in place of the project title', () => {
  const text = writeLilypond(SCORE, meterNumbers, { ...DEFAULT_OPTIONS, title: 'Spring Song' });

  expect(text).toContain('  title = "Spring Song"');
  expect(text).not.toContain('title = "Song"');
});

test('an empty title keeps the project title', () => {
  const text = writeLilypond(SCORE, meterNumbers, DEFAULT_OPTIONS);

  expect(text).toContain('  title = "Song"');
});

test('a title with quotes and a backslash is quoted safely', () => {
  const options = { ...DEFAULT_OPTIONS, title: 'The "Big" \\ Tune' };

  const text = writeLilypond(SCORE, meterNumbers, options);

  expect(text).toContain('  title = "The \\"Big\\" \\\\ Tune"');
});
