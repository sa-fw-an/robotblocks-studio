import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { Score, ScoreDrum, ScorePart, WrittenNote } from '../../score/services';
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
  const meter = { beatsPerBar: 4, beatValue: QUARTER, top: 4, bottom: 4 };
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

test('with the default options the file has MIDI, the usual footer and no other header words', () => {
  const text = writeLilypond(SCORE, DEFAULT_OPTIONS);

  expect(text).toContain('  \\midi { }');
  expect(text).toContain('  title = "Song"');
  expect(text).toContain('  tagline = "Made with RobotBlocks Studio"');
  expect(text).not.toMatch(/composer|dedication|copyright|TabStaff/);
});

test('the words from Settings are written in the header, quoted safely', () => {
  const text = writeLilypond(SCORE, {
    ...DEFAULT_OPTIONS,
    title: 'The "Big" \\ Tune',
    author: 'Ana "A" Ruiz',
    dedication: 'For Mia',
    copyright: '© 2026 "Ana"',
    tagline: 'Class 4B',
  });

  expect(text).toContain('  title = "The \\"Big\\" \\\\ Tune"');
  expect(text).toContain('  composer = "Ana \\"A\\" Ruiz"');
  expect(text).toContain('  dedication = "For Mia"');
  expect(text).toContain('  copyright = "© 2026 \\"Ana\\""');
  expect(text).toContain('  tagline = "Class 4B"');
});

test('with MIDI turned off the score has no midi block', () => {
  const text = writeLilypond(SCORE, { ...DEFAULT_OPTIONS, includesMidi: false });

  expect(text).not.toContain('\\midi');
  expect(text).toContain('  \\layout { }\n}');
});

test('guitar tablature adds a tab staff with its own clef, with a voice for each pitch part and none for drums', () => {
  const text = writeLilypond(SCORE, { ...DEFAULT_OPTIONS, includesTablature: true });

  expect(text).toContain(
    [
      '    \\new TabStaff = "guitar tab" <<',
      '      \\clef moderntab',
      '      \\context TabVoice = "partOne" \\partOne',
      '    >>',
    ].join('\n'),
  );
  expect(text).not.toContain('TabVoice = "partTwo"');
  // The part's own clef is on its staff only, or it would reach the tab staff too.
  expect(text).toContain('    \\new Staff { \\clef "treble" \\partOne }');
  expect(text).not.toMatch(/partOne = \{\n {2}\\clef/);
});
