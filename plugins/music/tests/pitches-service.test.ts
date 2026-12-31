import { expect, test } from 'vitest';
import { makePitchesService } from '../pitches-service';

const pitches = makePitchesService();

test('solfège is fixed do, so do 4 and C 4 are the same semitone', () => {
  expect(pitches.semitonesOf({ name: 'do', octave: 4 })).toBe(48);
  expect(pitches.semitonesOf({ name: 'C', octave: 4 })).toBe(48);
});

test('sharps go up and flats go down, in signs or in symbols', () => {
  expect(pitches.semitonesOf({ name: 'sol#', octave: 4 })).toBe(56);
  expect(pitches.semitonesOf({ name: 'fa♯', octave: 3 })).toBe(42);
  expect(pitches.semitonesOf({ name: 'Bb', octave: 4 })).toBe(58);
  expect(pitches.semitonesOf({ name: 'ti♭♭', octave: 4 })).toBe(57);
});

test('a name that is not a pitch reads as nothing', () => {
  expect(pitches.semitonesOf({ name: 'hello', octave: 4 })).toBeUndefined();
  expect(pitches.semitonesOf({ name: 'H', octave: 4 })).toBeUndefined();
  expect(pitches.semitonesOf({ name: 'sol###', octave: 4 })).toBeUndefined();
});

test('tools hear la 4 at 440 Hz and do 4 at middle C', () => {
  expect(pitches.hertzOfSemitones(57)).toBe(440);
  expect(pitches.hertzOfSemitones(48)).toBeCloseTo(261.63, 2);
});

test('a pitch slot reads as its saved name and octave, and anything else as nothing', () => {
  expect(pitches.readPitch({ name: 'tib', octave: 4 })).toEqual({ name: 'tib', octave: 4 });
  expect(pitches.readPitch({ block: 'b1' })).toBeUndefined();
  expect(pitches.readPitch({ name: 'sol', octave: '4' })).toBeUndefined();
  expect(pitches.readPitch('sol 4')).toBeUndefined();
  expect(pitches.readPitch(undefined)).toBeUndefined();
});

test('a saved pitch sounds at its hertz, and a name that is not a pitch at none', () => {
  expect(pitches.hertzOf({ name: 'la', octave: 4 })).toBe(440);
  expect(pitches.hertzOf({ name: 'hello', octave: 4 })).toBeUndefined();
});
