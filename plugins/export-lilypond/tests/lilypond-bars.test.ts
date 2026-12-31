import { makeFraction } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { Score, ScoreMeasure, ScoreMeter, ScorePart } from '../../score/services';
import { writeLilypond } from '../write-lilypond';
import { DEFAULT_OPTIONS } from './default-options';

const QUARTER = makeFraction(1, 4);
const C_MAJOR = { tonic: { step: 'C', alter: 0 }, mode: 'major', fifths: 0 };
const FOUR_FOUR: ScoreMeter = { beatsPerBar: 4, beatValue: QUARTER, top: 4, bottom: 4 };
const THREE_FOUR: ScoreMeter = { beatsPerBar: 3, beatValue: QUARTER, top: 3, bottom: 4 };
const SIX_EIGHT: ScoreMeter = { beatsPerBar: 2, beatValue: makeFraction(3, 8), top: 6, bottom: 8 };

// One note as long as asked, which may start a new meter.
function bar(length: Fraction, newMeter?: ScoreMeter): ScoreMeasure {
  const change = newMeter === undefined ? {} : { change: { meter: newMeter } };
  const pitches = [{ step: 'C', alter: 0, octave: 4 }];
  const note = { pitches, drums: [], value: QUARTER, dots: 0, length, isTiedToNext: false };
  return { notes: [{ ...note, ...change }] };
}

const FOUR = bar(makeFraction(4, 4));
const THREE = bar(makeFraction(3, 4));

function part(meter: ScoreMeter, measures: ScoreMeasure[], extra: Partial<ScorePart> = {}) {
  return { name: '', clef: 'treble', key: C_MAJOR, meter, measures, ...extra } as const;
}

function write(parts: ScorePart[], includesTablature = false): string {
  const score: Score = { title: 'Song', tempo: 90, parts, rounded: [] };
  return writeLilypond(score, { ...DEFAULT_OPTIONS, includesTablature });
}

// The block that gives each of these kinds of staff bar lines of its own.
function ownBarLines(block: string, kinds: string[]): string {
  return [
    `  \\${block} {`,
    '    \\context { \\Score \\remove "Timing_translator" }',
    ...kinds.map((kind) => `    \\context { \\${kind} \\consists "Timing_translator" }`),
    '  }',
  ].join('\n');
}

test('parts in different meters each get bar lines of their own, on paper and in the MIDI file', () => {
  const four = part(FOUR_FOUR, [FOUR, FOUR]);
  const three = part(THREE_FOUR, [THREE, THREE]);
  const drums = part(THREE_FOUR, [THREE], { clef: 'percussion' });

  const pitched = write([four, three]);
  expect(pitched).toContain(
    `${ownBarLines('layout', ['Staff'])}\n${ownBarLines('midi', ['Staff'])}\n}`,
  );
  // Each kind of staff in the file once, and no other.
  expect(write([four, three, drums], true)).toContain(
    ownBarLines('layout', ['Staff', 'DrumStaff', 'TabStaff']),
  );
});

const CUT_SHORT = { ...bar(makeFraction(2, 4)), isCutShort: true };

test.each<[string, ScorePart, ScorePart]>([
  ['3/4 and 6/8, as long as each other', part(THREE_FOUR, [THREE]), part(SIX_EIGHT, [THREE])],
  [
    'a meter change in one part only',
    part(FOUR_FOUR, [FOUR, bar(makeFraction(3, 4), THREE_FOUR)]),
    part(FOUR_FOUR, [FOUR, FOUR]),
  ],
  [
    'a bar cut short in one part only',
    part(FOUR_FOUR, [CUT_SHORT, bar(makeFraction(4, 4), FOUR_FOUR)]),
    part(FOUR_FOUR, [FOUR, FOUR]),
  ],
  [
    'a pickup in one part only',
    part(FOUR_FOUR, [bar(QUARTER), FOUR], { pickup: QUARTER }),
    part(FOUR_FOUR, [FOUR, FOUR]),
  ],
])('bars differ with %s', (_what, one, other) => {
  expect(write([one, other])).toContain('\\remove "Timing_translator"');
});

test('parts whose bars are the same share them, also when one ends sooner', () => {
  const change = bar(makeFraction(3, 4), THREE_FOUR);
  const long = part(FOUR_FOUR, [FOUR, change, THREE]);

  expect(write([long, part(FOUR_FOUR, [FOUR, change]), part(FOUR_FOUR, [bar(QUARTER)])])).toContain(
    '  \\layout { }\n  \\midi { }\n}',
  );
});

test('pitch parts in different meters each get a tab staff of their own, since one staff has one meter', () => {
  const four = part(FOUR_FOUR, [FOUR]);
  const drums = part(THREE_FOUR, [THREE], { clef: 'percussion' });
  const tabStaffs = (text: string) => text.match(/\\new TabStaff/g)?.length;

  expect(tabStaffs(write([four, part(THREE_FOUR, [THREE])], true))).toBe(2);
  expect(tabStaffs(write([four, four, drums], true))).toBe(1);
});
