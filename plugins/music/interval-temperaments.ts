// v3's tunings that are not equal, with intervals keyed in short names like P5 for v3's "perfect 5"
// (v3 musicutils-temperament.js TEMPERAMENT).

/** A v3 tuning that is not equal: its note names and ratios above C, and its ratio for each interval above the base pitch. */
export type IntervalTemperament = {
  noteNames: readonly string[];
  ratios: readonly number[];
  intervals: Readonly<Record<string, number>>;
};

const TWELVE_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

const JUST_INTONATION: IntervalTemperament = {
  noteNames: TWELVE_NAMES,
  ratios: [1, 16 / 15, 9 / 8, 6 / 5, 5 / 4, 4 / 3, 45 / 32, 3 / 2, 8 / 5, 5 / 3, 9 / 5, 15 / 8],
  intervals: {
    P1: 1,
    m2: 16 / 15,
    A1: 16 / 15,
    M2: 9 / 8,
    A2: 6 / 5,
    m3: 6 / 5,
    M3: 5 / 4,
    A3: 4 / 3,
    d4: 5 / 4,
    P4: 4 / 3,
    A4: 45 / 32,
    d5: 45 / 32,
    P5: 3 / 2,
    A5: 8 / 5,
    m6: 8 / 5,
    M6: 5 / 3,
    A6: 16 / 9,
    m7: 16 / 9,
    M7: 15 / 8,
    A7: 2,
    d8: 15 / 8,
    P8: 2,
  },
};

const PYTHAGOREAN: IntervalTemperament = {
  noteNames: TWELVE_NAMES,
  ratios: [
    1,
    256 / 243,
    9 / 8,
    32 / 27,
    81 / 64,
    4 / 3,
    729 / 512,
    3 / 2,
    128 / 81,
    27 / 16,
    16 / 9,
    243 / 128,
  ],
  intervals: {
    P1: 1,
    m2: 256 / 243,
    A1: 256 / 243,
    M2: 9 / 8,
    A2: 32 / 27,
    m3: 32 / 27,
    M3: 81 / 64,
    A3: 4 / 3,
    d4: 81 / 64,
    P4: 4 / 3,
    A4: 729 / 512,
    d5: 729 / 512,
    P5: 3 / 2,
    A5: 128 / 81,
    m6: 128 / 81,
    M6: 27 / 16,
    A6: 16 / 9,
    m7: 16 / 9,
    M7: 243 / 128,
    A7: 2,
    d8: 243 / 128,
    P8: 2,
  },
};

// 19 notes a third of a syntonic comma apart in fifths, as v3 rounds them.
const THIRD_COMMA_MEANTONE: IntervalTemperament = {
  noteNames: [
    ...['C', 'C♯', 'D♭', 'D', 'D♯', 'E♭', 'E', 'E♯', 'F', 'F♯'],
    ...['G♭', 'G', 'G♯', 'A♭', 'A', 'A♯', 'B♭', 'B', 'B♯'],
  ],
  ratios: [
    ...[1, 1.037156, 1.075693, 1.115656, 1.157109, 1.200103, 1.244694, 1.290943, 1.338902, 1.38865],
    ...[1.440247, 1.493762, 1.549255, 1.60682, 1.666524, 1.728445, 1.792668, 1.859266, 1.92835],
  ],
  intervals: {
    P1: 1,
    m2: 1.075693,
    A1: 1.037156,
    M2: 1.115656,
    A2: 1.157109,
    m3: 1.200103,
    M3: 1.244694,
    A3: 1.290943,
    d4: 1.290943,
    P4: 1.338902,
    A4: 1.38865,
    d5: 1.440247,
    P5: 1.493762,
    A5: 1.549255,
    m6: 1.60682,
    M6: 1.666524,
    A6: 1.728445,
    m7: 1.792668,
    M7: 1.859266,
    A7: 1.92835,
    d8: 1.92835,
    P8: 2,
  },
};

// v3 calls this quarter-comma meantone, but its 21 notes are pure 5-limit ratios.
const QUARTER_COMMA_MEANTONE: IntervalTemperament = {
  noteNames: [
    ...['C', 'C♯', 'D♭', 'D', 'D♯', 'E♭', 'E', 'F♭', 'E♯', 'F', 'F♯'],
    ...['G♭', 'G', 'G♯', 'A♭', 'A', 'A♯', 'B♭', 'B', 'C♭', 'B♯'],
  ],
  ratios: [
    ...[1, 25 / 24, 16 / 15, 9 / 8, 75 / 64, 6 / 5, 5 / 4, 32 / 25, 125 / 96, 4 / 3, 25 / 18],
    ...[36 / 25, 3 / 2, 25 / 16, 8 / 5, 5 / 3, 125 / 72, 9 / 5, 15 / 8, 48 / 25, 125 / 64],
  ],
  intervals: {
    P1: 1,
    m2: 16 / 15,
    A1: 25 / 24,
    M2: 9 / 8,
    A2: 75 / 64,
    m3: 6 / 5,
    M3: 5 / 4,
    d4: 32 / 25,
    A3: 125 / 96,
    P4: 4 / 3,
    A4: 25 / 18,
    d5: 36 / 25,
    P5: 3 / 2,
    A5: 25 / 16,
    m6: 8 / 5,
    M6: 5 / 3,
    A6: 125 / 72,
    m7: 9 / 5,
    M7: 15 / 8,
    d8: 48 / 25,
    A7: 125 / 64,
    P8: 2,
  },
};

/** v3's tunings by our names: just intonation, Pythagorean, and its two meantones. */
export const INTERVAL_TEMPERAMENTS: Readonly<Record<string, IntervalTemperament>> = {
  just: JUST_INTONATION,
  pythagorean: PYTHAGOREAN,
  'meantone-third': THIRD_COMMA_MEANTONE,
  'meantone-quarter': QUARTER_COMMA_MEANTONE,
};
