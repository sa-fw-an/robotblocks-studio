import { expect, test } from 'vitest';
import { readPitch } from '../read-pitch';

test('a letter name gives its letter, accidental and octave', () => {
  expect(readPitch('C♯ 4')).toEqual({ letter: 0, alter: 1, octave: 4, cents: 0 });
  expect(readPitch('B♭3')).toEqual({ letter: 6, alter: -1, octave: 3, cents: 0 });
});

test('solfège and East Indian names are fixed do, so sol is G and pa is G', () => {
  expect(readPitch('sol 4')).toMatchObject({ letter: 4, octave: 4 });
  expect(readPitch('pa 4')).toMatchObject({ letter: 4, octave: 4 });
  expect(readPitch('fa♯ 5')).toMatchObject({ letter: 3, alter: 1, octave: 5 });
});

test('a 19-step E♯ keeps its own name, and double accidentals count twice', () => {
  expect(readPitch('E♯ 4')).toMatchObject({ letter: 2, alter: 1 });
  expect(readPitch('F𝄪 4')).toMatchObject({ letter: 3, alter: 2 });
  expect(readPitch('B𝄫 4')).toMatchObject({ letter: 6, alter: -2 });
});

test('cents after a name are kept', () => {
  expect(readPitch('E 5 +20¢')).toEqual({ letter: 2, alter: 0, octave: 5, cents: 20 });
  expect(readPitch('A 4 -12.5¢')).toMatchObject({ cents: -12.5 });
});

test('a pitch in hertz is the nearest key, spelled with sharps, and its cents', () => {
  expect(readPitch('440 Hz')).toEqual({ letter: 5, alter: 0, octave: 4, cents: 0 });
  expect(readPitch('277.1826 Hz')).toMatchObject({ letter: 0, alter: 1, octave: 4 });
  expect(readPitch('450 Hz')).toMatchObject({ letter: 5, octave: 4, cents: 39 });
});

test('text that is no pitch gives nothing', () => {
  expect(readPitch('snare')).toBeUndefined();
  expect(readPitch('C? 4')).toBeUndefined();
});
