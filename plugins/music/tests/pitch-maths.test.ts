import { expect, test } from 'vitest';
import { hertzOf, pitchFromSemitone, semitoneFromHertz, semitoneOf } from '../pitch-hertz';
import type { Tuning } from '../pitch-hertz';
import { pitchToText, readPitchName, readPitchText, writePitchName } from '../pitch-names';
import { readTypedPitch } from '../pitch-value';
import { stepPitch } from '../pitch-moves';
import { intervalInScale, scaleStepsBetween, stepAlongScale, tonicStep } from '../scales';
import { EQUAL_TEMPERAMENT } from '../temperaments';

const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11];
const C_MAJOR: Tuning = {
  key: { tonic: 'C', mode: 'major' },
  scale: { tonic: 0, offsets: MAJOR_SCALE },
  isMovableDo: false,
  a4: 440,
  temperament: EQUAL_TEMPERAMENT,
};
const G_MAJOR: Tuning = {
  ...C_MAJOR,
  key: { tonic: 'G', mode: 'major' },
  scale: { tonic: 7, offsets: MAJOR_SCALE },
};

function hertzOfPitch(name: string, octave: number, tuning = C_MAJOR): number {
  const semitone = semitoneOf({ name, octave }, tuning);
  if (semitone === undefined) throw new Error(`${name} is not a pitch`);
  return hertzOf(semitone, tuning.a4);
}

test('pitch names are read in any case, with sharps and flats as # b ♯ ♭', () => {
  expect(readPitchName('sol')).toEqual({ base: 'sol', accidental: 0 });
  expect(readPitchName('Fa♯')).toEqual({ base: 'fa', accidental: 1 });
  expect(readPitchName('bb')).toEqual({ base: 'B', accidental: -1 });
  expect(readPitchName('G##')).toEqual({ base: 'G', accidental: 2 });
  expect(readPitchName('sol###')).toBeUndefined();
  expect(readPitchName('xyz')).toBeUndefined();
});

test('other double sharps and flats are read too: x, * and 𝄪, and 𝄫', () => {
  expect(readPitchName('Cx')).toEqual({ base: 'C', accidental: 2 });
  expect(readPitchName('sol*')).toEqual({ base: 'sol', accidental: 2 });
  expect(readPitchName('F𝄪')).toEqual({ base: 'F', accidental: 2 });
  expect(readPitchName('B𝄫')).toEqual({ base: 'B', accidental: -2 });
});

test('East Indian names are read as their solfège: pa is sol, dha♭ is la♭', () => {
  expect(readPitchName('pa')).toEqual({ base: 'sol', accidental: 0 });
  expect(readPitchName('dha♭')).toEqual({ base: 'la', accidental: -1 });
  expect(readPitchText('sa 5')).toEqual({ name: 'do', octave: 5 });
});

test('a pitch is saved in one fixed form and shown with ♯ and ♭', () => {
  expect(writePitchName({ base: 'ti', accidental: -1 })).toBe('tib');
  expect(readPitchText('Fa♯ 5')).toEqual({ name: 'fa#', octave: 5 });
  expect(readPitchText('C4')).toEqual({ name: 'C', octave: 4 });
  expect(readPitchText('sol')).toEqual({ name: 'sol', octave: 4 });
  expect(pitchToText({ name: 'tib', octave: 3 })).toBe('ti♭ 3');
});

// Ported from the v4 singer tests: sol 4, G4 and g4 are all 392 Hz.
test('The pitch maths passes the v4 singer tests, ported: sol 4, G4 and g4 are 392 Hz', () => {
  expect(Math.round(hertzOfPitch('sol', 4))).toBe(392);
  expect(Math.round(hertzOfPitch('G', 4))).toBe(392);
  expect(Math.round(hertzOfPitch('g', 4))).toBe(392);
  expect(Math.round(hertzOf(55, 440))).toBe(392);
});

test('The pitch maths passes the v4 singer tests, ported: tuning A4 sets C0', () => {
  expect(hertzOfPitch('A', 4)).toBe(440);
  expect(hertzOfPitch('C', 0)).toBeCloseTo(16.35, 2);
  expect(hertzOfPitch('C', 0, { ...C_MAJOR, a4: 441 })).toBeCloseTo(16.39, 2);
});

test('The pitch maths passes the v4 singer tests, ported: scalar and semitone moves from sol', () => {
  const la = stepPitch({ name: 'sol', octave: 4 }, 1, C_MAJOR);
  expect(la).toEqual({ name: 'la', octave: 4 });
  expect(Math.round(hertzOfPitch(la.name, la.octave))).toBe(440);
  expect(stepPitch(la, -1, C_MAJOR)).toEqual({ name: 'sol', octave: 4 });
  expect(Math.round(hertzOf((semitoneOf(la, C_MAJOR) ?? 0) - 2, 440))).toBe(392);
});

test('The pitch maths passes the v4 singer tests, ported: scalar transforms in C and G major', () => {
  const c4 = 48;
  expect(stepAlongScale(c4, C_MAJOR.scale, 2)).toBe(c4 + 4);
  expect(stepAlongScale(c4 + 7, G_MAJOR.scale, 3)).toBe(c4 + 12);
  expect(stepPitch({ name: 'G', octave: 4 }, 3, G_MAJOR)).toEqual({ name: 'C', octave: 5 });
});

test('a scalar step from outside the scale lands on the scale first: C♯ up 2 in C major is E', () => {
  const c4 = 48;
  expect(stepAlongScale(c4 + 1, C_MAJOR.scale, 2)).toBe(c4 + 4);
  expect(stepAlongScale(c4 + 1, C_MAJOR.scale, -1)).toBe(c4);
});

test('a scalar interval from outside the scale counts from the scale note that way: B♭ up 1 is B', () => {
  const bFlat3 = 46;
  expect(intervalInScale(bFlat3, C_MAJOR.scale, 1)).toBe(bFlat3 + 1);
  expect(intervalInScale(bFlat3, C_MAJOR.scale, -1)).toBe(bFlat3 - 2);
});

test('scale steps between two pitches count walking up: an overshoot counts as a step', () => {
  const c4 = 48;
  expect(scaleStepsBetween(c4 + 7, c4 + 12, C_MAJOR.scale)).toBe(3);
  expect(scaleStepsBetween(c4 + 1, c4 + 4, C_MAJOR.scale)).toBe(2);
  expect(scaleStepsBetween(c4 + 4, c4 + 1, C_MAJOR.scale)).toBe(-2);
});

test('a scalar step of a billion moves whole octaves at once', () => {
  const c4 = 48;
  const steps = 1_000_000_000;
  expect(stepAlongScale(c4, C_MAJOR.scale, steps * 7)).toBe(c4 + steps * 12);
  expect(stepAlongScale(c4 + 1, C_MAJOR.scale, -(steps * 7 + 1))).toBe(c4 - steps * 12);
});

test('scale steps between pitches far apart count every step: C1 to C10 is 108 semitones', () => {
  const chromatic = { tonic: 0, offsets: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] };
  expect(scaleStepsBetween(12, 120, chromatic)).toBe(108);
  expect(scaleStepsBetween(121, 13, C_MAJOR.scale)).toBe(-64);
});

test('walking up the G major scale crosses into the next octave at C', () => {
  let pitch = { name: 'G', octave: 4 };
  const names: string[] = [];
  for (let step = 0; step < 7; step++) {
    pitch = stepPitch(pitch, 1, G_MAJOR);
    names.push(pitchToText(pitch));
  }
  expect(names).toEqual(['A 4', 'B 4', 'C 5', 'D 5', 'E 5', 'F♯ 5', 'G 5']);
});

test('with movable do, do is the tonic, set an octave down from F♯ to B; without it, do is always C', () => {
  const movable = { ...G_MAJOR, isMovableDo: true };
  const dMajor = {
    ...C_MAJOR,
    key: { tonic: 'D', mode: 'major' },
    scale: { tonic: 2, offsets: MAJOR_SCALE },
    isMovableDo: true,
  };
  expect(semitoneOf({ name: 'do', octave: 4 }, movable)).toBe(43);
  expect(semitoneOf({ name: 'do', octave: 4 }, dMajor)).toBe(50);
  expect(semitoneOf({ name: 'do', octave: 4 }, G_MAJOR)).toBe(48);
  expect(semitoneOf({ name: 'G', octave: 4 }, movable)).toBe(55);
});

// E phrygian's and F lydian's syllables sit in the same octave as C major's, since they share its notes.
test.each([
  { tonic: 'D', mode: 'dorian', name: 're', offsets: [0, 2, 3, 5, 7, 9, 10], semitone: 50 },
  { tonic: 'E', mode: 'phrygian', name: 'mi', offsets: [0, 1, 3, 5, 7, 8, 10], semitone: 52 },
  { tonic: 'F', mode: 'lydian', name: 'fa', offsets: [0, 2, 4, 6, 7, 9, 11], semitone: 53 },
  { tonic: 'G', mode: 'mixolydian', name: 'sol', offsets: [0, 2, 4, 5, 7, 9, 10], semitone: 55 },
  { tonic: 'B', mode: 'locrian', name: 'ti', offsets: [0, 1, 3, 5, 6, 8, 10], semitone: 59 },
])('with movable do, $tonic $mode names its tonic $name 4, as C major does', (mode) => {
  const tuning = {
    ...C_MAJOR,
    key: { tonic: mode.tonic, mode: mode.mode },
    scale: { tonic: tonicStep(mode), offsets: mode.offsets },
    isMovableDo: true,
  };
  expect(semitoneOf({ name: mode.name, octave: 4 }, tuning)).toBe(mode.semitone);
  expect(semitoneOf({ name: 'do', octave: 4 }, tuning)).toBe(48);
});

test.each(['minor', 'aeolian', 'natural-minor', 'ethiopian', 'geez'])(
  'with movable do in A %s, la is the tonic A and do is C, as minor is la-based',
  (mode) => {
    const aMinor = {
      ...C_MAJOR,
      key: { tonic: 'A', mode },
      scale: { tonic: 9, offsets: [0, 2, 3, 5, 7, 8, 10] },
      isMovableDo: true,
    };
    expect(semitoneOf({ name: 'la', octave: 4 }, aMinor)).toBe(57);
    expect(semitoneOf({ name: 'do', octave: 4 }, aMinor)).toBe(48);
    expect(pitchFromSemitone(57, 'solfege', aMinor)).toEqual({ name: 'la', octave: 4 });
  },
);

test('a semitone is named with sharps, or with flats in a flat key, and reads back the same', () => {
  const fMajor = { ...C_MAJOR, key: { tonic: 'F', mode: 'major' } };
  expect(pitchFromSemitone(58, 'letters', C_MAJOR)).toEqual({ name: 'A#', octave: 4 });
  expect(pitchFromSemitone(58, 'solfege', fMajor)).toEqual({ name: 'tib', octave: 4 });
  for (let semitone = 40; semitone < 64; semitone++) {
    expect(semitoneOf(pitchFromSemitone(semitone, 'solfege', G_MAJOR), G_MAJOR)).toBe(semitone);
  }
});

test('a pitch is spelled by the key signature of the tonic and mode: D minor and C minor use flats', () => {
  const dMinor = { ...C_MAJOR, key: { tonic: 'D', mode: 'minor' } };
  const cMinor = { ...C_MAJOR, key: { tonic: 'C', mode: 'minor' } };
  const aMinor = { ...C_MAJOR, key: { tonic: 'A', mode: 'minor' } };
  const fSharpMinor = { ...C_MAJOR, key: { tonic: 'F#', mode: 'minor' } };
  expect(pitchFromSemitone(58, 'letters', dMinor)).toEqual({ name: 'Bb', octave: 4 });
  expect(pitchFromSemitone(51, 'letters', cMinor)).toEqual({ name: 'Eb', octave: 4 });
  expect(pitchFromSemitone(56, 'letters', aMinor)).toEqual({ name: 'G#', octave: 4 });
  expect(pitchFromSemitone(54, 'letters', fSharpMinor)).toEqual({ name: 'F#', octave: 4 });
});

test('other modes spell like their tonic’s major, or minor when they have a minor third: F and C minor pentatonic', () => {
  const fPentatonic = {
    ...C_MAJOR,
    key: { tonic: 'F', mode: 'major-pentatonic' },
    scale: { tonic: 5, offsets: [0, 2, 4, 7, 9] },
  };
  const cMinorPentatonic = {
    ...C_MAJOR,
    key: { tonic: 'C', mode: 'minor-pentatonic' },
    scale: { tonic: 0, offsets: [0, 3, 5, 7, 10] },
  };
  expect(pitchFromSemitone(58, 'letters', fPentatonic)).toEqual({ name: 'Bb', octave: 4 });
  expect(pitchFromSemitone(56, 'letters', cMinorPentatonic)).toEqual({ name: 'Ab', octave: 4 });
});

test('harmonic minor spells like its natural minor: D with flats, E with sharps, even for a pitch number', () => {
  const dHarmonicMinor = { ...C_MAJOR, key: { tonic: 'D', mode: 'harmonic-minor' } };
  const eHarmonicMinor = { ...C_MAJOR, key: { tonic: 'E', mode: 'harmonic-minor' } };
  expect(pitchFromSemitone(58, 'letters', dHarmonicMinor)).toEqual({ name: 'Bb', octave: 4 });
  expect(pitchFromSemitone(51, 'letters', eHarmonicMinor, 'flat')).toEqual({
    name: 'D#',
    octave: 4,
  });
});

test('a note of the scale keeps its own letter: E♯ in F♯ major, C♭ in G♭ major, C♯ in D harmonic minor', () => {
  const fSharpMajor = {
    ...C_MAJOR,
    key: { tonic: 'F#', mode: 'major' },
    scale: { tonic: 6, offsets: MAJOR_SCALE },
  };
  const gFlatMajor = {
    ...C_MAJOR,
    key: { tonic: 'Gb', mode: 'major' },
    scale: { tonic: 6, offsets: MAJOR_SCALE },
  };
  const dHarmonicMinor = {
    ...C_MAJOR,
    key: { tonic: 'D', mode: 'harmonic-minor' },
    scale: { tonic: 2, offsets: [0, 2, 3, 5, 7, 8, 11] },
  };
  expect(pitchFromSemitone(53, 'letters', fSharpMajor)).toEqual({ name: 'E#', octave: 4 });
  expect(pitchFromSemitone(59, 'letters', gFlatMajor)).toEqual({ name: 'Cb', octave: 5 });
  expect(pitchFromSemitone(49, 'letters', dHarmonicMinor)).toEqual({ name: 'C#', octave: 4 });
  expect(pitchFromSemitone(53, 'solfege', fSharpMajor)).toEqual({ name: 'mi#', octave: 4 });
});

test('B♯ belongs to the octave below its sound, as in scientific pitch notation: C♯ major names C4 B♯3', () => {
  const cSharpMajor = {
    ...C_MAJOR,
    key: { tonic: 'C#', mode: 'major' },
    scale: { tonic: 1, offsets: MAJOR_SCALE },
  };
  expect(pitchFromSemitone(48, 'letters', cSharpMajor)).toEqual({ name: 'B#', octave: 3 });
  expect(semitoneOf({ name: 'B#', octave: 3 }, cSharpMajor)).toBe(48);
  expect(semitoneOf({ name: 'Cb', octave: 4 }, C_MAJOR)).toBe(47);
});

// C locrian, F phrygian and F locrian have flat signatures.
test.each([
  { tonic: 'C', mode: 'locrian' },
  { tonic: 'F', mode: 'phrygian' },
  { tonic: 'F', mode: 'locrian' },
])('$tonic $mode spells with flats, as its key signature has', (key) => {
  expect(pitchFromSemitone(49, 'letters', { ...C_MAJOR, key })).toEqual({ name: 'Db', octave: 4 });
});

test('a natural key like C major spells a pitch number with flats, but a sharp key with sharps', () => {
  expect(pitchFromSemitone(49, 'letters', C_MAJOR, 'flat')).toEqual({ name: 'Db', octave: 4 });
  expect(pitchFromSemitone(49, 'letters', G_MAJOR, 'flat')).toEqual({ name: 'C#', octave: 4 });
});

test('hertz turn back into the nearest semitone', () => {
  expect(semitoneFromHertz(440, 440)).toBe(57);
  expect(semitoneFromHertz(395, 440)).toBe(55);
});

test('a pitch or a step too big to count exactly still ends its walk along the scale', () => {
  const { scale } = C_MAJOR;
  const tooBig = 2 ** 53;

  expect(stepAlongScale(48, scale, 1e308)).toBeGreaterThan(1e307);
  expect(Number.isFinite(stepAlongScale(tooBig, scale, 1))).toBe(true);
  expect(Number.isFinite(intervalInScale(tooBig + 2, scale, 1))).toBe(true);
  expect(scaleStepsBetween(0, tooBig * 4, scale)).toBeGreaterThan(tooBig);
});

test('text longer than any pitch name is no pitch, and is read at once', () => {
  expect(readPitchText(`C${' '.repeat(200)}4`)).toBeUndefined();
  expect(readTypedPitch(`4${' '.repeat(100_000)}x`)).toBeUndefined();
  expect(readTypedPitch('440 Hz')).toBe(440);
});
