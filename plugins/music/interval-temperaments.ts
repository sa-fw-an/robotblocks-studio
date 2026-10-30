import { fifthsAboveC } from './key-spelling';
import { readPitchName } from './pitch-names';

// The tunings that are not equal, with intervals keyed in short names like P5 for v3's "perfect 5"
// (v3 musicutils-temperament.js TEMPERAMENT). The ratios follow each tuning's definition, not v3's tables.

/** A tuning that is not equal: its note names and ratios above C, and its ratio for each interval above the base pitch. */
export type IntervalTemperament = {
  noteNames: readonly string[];
  ratios: readonly number[];
  intervals: Readonly<Record<string, number>>;
};

const SEMITONES_PER_OCTAVE = 12;
const FIFTH_SEMITONES = 7;
const OCTAVE_RATIO = 2;
const PURE_FIFTH = 3 / 2;
// Four pure fifths overshoot a pure major third (5/4, two octaves down) by this much.
const SYNTONIC_COMMA = 81 / 80;
// Meantones narrow each fifth by part of the comma: a quarter makes the major third pure, a third the minor third.
const QUARTER_COMMA_FIFTH = PURE_FIFTH / SYNTONIC_COMMA ** (1 / 4);
const THIRD_COMMA_FIFTH = PURE_FIFTH / SYNTONIC_COMMA ** (1 / 3);

// Each interval's fifths above the base (below 0 for fewer) and its semitones: a major third is 4 fifths, C to E.
const INTERVAL_FIFTHS: Readonly<Record<string, readonly [number, number]>> = {
  d2: [-12, 0],
  P1: [0, 0],
  A1: [7, 1],
  m2: [-5, 1],
  M2: [2, 2],
  d3: [-10, 2],
  A2: [9, 3],
  m3: [-3, 3],
  M3: [4, 4],
  d4: [-8, 4],
  A3: [11, 5],
  P4: [-1, 5],
  A4: [6, 6],
  d5: [-6, 6],
  P5: [1, 7],
  d6: [-11, 7],
  A5: [8, 8],
  m6: [-4, 8],
  M6: [3, 9],
  d7: [-9, 9],
  A6: [10, 10],
  m7: [-2, 10],
  M7: [5, 11],
  d8: [-7, 11],
  A7: [12, 12],
  P8: [0, 12],
};

// In a tuning built from one size of fifth, an interval is its fifths, brought back by octaves to its own size.
function intervalsFromFifth(fifth: number): Record<string, number> {
  const intervals: Record<string, number> = {};
  for (const [name, [fifths, semitones]] of Object.entries(INTERVAL_FIFTHS)) {
    const octaves = (fifths * FIFTH_SEMITONES - semitones) / SEMITONES_PER_OCTAVE;
    intervals[name] = fifth ** fifths / OCTAVE_RATIO ** octaves;
  }
  return intervals;
}

// Each note's ratio above C: its fifths above C, brought into the octave from C up.
function ratiosFromFifth(fifth: number, noteNames: readonly string[]): number[] {
  return noteNames.map((noteName) => {
    const name = readPitchName(noteName) ?? { base: 'C', accidental: 0 };
    const ratio = fifth ** fifthsAboveC(name);
    return ratio / OCTAVE_RATIO ** Math.floor(Math.log2(ratio));
  });
}

function temperamentFromFifth(fifth: number, noteNames: readonly string[]): IntervalTemperament {
  return {
    noteNames,
    ratios: ratiosFromFifth(fifth, noteNames),
    intervals: intervalsFromFifth(fifth),
  };
}

// The 12 notes from D♭ to F♯ in fifths, as just intonation and Pythagorean tuning are usually laid out.
const TWELVE_NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];

// Five-limit just intonation. A chromatic semitone (25/24) apart from its letter, C♯ is lower than D♭ (16/15).
const JUST_INTONATION: IntervalTemperament = {
  noteNames: TWELVE_NAMES,
  ratios: [1, 16 / 15, 9 / 8, 6 / 5, 5 / 4, 4 / 3, 45 / 32, 3 / 2, 8 / 5, 5 / 3, 16 / 9, 15 / 8],
  intervals: {
    P1: 1,
    A1: 25 / 24,
    m2: 16 / 15,
    M2: 9 / 8,
    A2: 75 / 64,
    m3: 6 / 5,
    M3: 5 / 4,
    A3: 125 / 96,
    d4: 32 / 25,
    P4: 4 / 3,
    A4: 45 / 32,
    d5: 64 / 45,
    P5: 3 / 2,
    A5: 25 / 16,
    m6: 8 / 5,
    M6: 5 / 3,
    A6: 125 / 72,
    m7: 16 / 9,
    M7: 15 / 8,
    A7: 125 / 64,
    d8: 48 / 25,
    P8: 2,
  },
};

/** The tunings that are not equal, by our names: just intonation, Pythagorean, and v3's two meantones. */
export const INTERVAL_TEMPERAMENTS: Readonly<Record<string, IntervalTemperament>> = {
  just: JUST_INTONATION,
  pythagorean: temperamentFromFifth(PURE_FIFTH, TWELVE_NAMES),
  'meantone-third': temperamentFromFifth(THIRD_COMMA_FIFTH, [
    ...['C', 'C♯', 'D♭', 'D', 'D♯', 'E♭', 'E', 'E♯', 'F', 'F♯'],
    ...['G♭', 'G', 'G♯', 'A♭', 'A', 'A♯', 'B♭', 'B', 'B♯'],
  ]),
  'meantone-quarter': temperamentFromFifth(QUARTER_COMMA_FIFTH, [
    ...['C', 'C♯', 'D♭', 'D', 'D♯', 'E♭', 'E', 'F♭', 'E♯', 'F', 'F♯'],
    ...['G♭', 'G', 'G♯', 'A♭', 'A', 'A♯', 'B♭', 'B', 'C♭', 'B♯'],
  ]),
};
