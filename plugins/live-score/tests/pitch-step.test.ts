import { expect, test } from 'vitest';
import { stepPitchName, stepPitchText } from '../pitch-step';

test('a pitch name steps in the kind of names it already uses', () => {
  expect(stepPitchName('sol', 1)).toEqual({ name: 'la', octaves: 0 });
  expect(stepPitchName('G', 1)).toEqual({ name: 'A', octaves: 0 });
  expect(stepPitchName('pa', -1)).toEqual({ name: 'ma', octaves: 0 });
});

test('a step keeps the accidental, and stepping past ti or below do crosses an octave', () => {
  expect(stepPitchName('fa#', 1)).toEqual({ name: 'sol#', octaves: 0 });
  expect(stepPitchName('B', 1)).toEqual({ name: 'C', octaves: 1 });
  expect(stepPitchName('do', -1)).toEqual({ name: 'ti', octaves: -1 });
});

test('a drawn pitch steps with its octave and cents, and a pitch in hertz stays', () => {
  expect(stepPitchText('ti 4', 1, 1)).toBe('do 5');
  expect(stepPitchText('E♭ 5 +2¢', -2, -4)).toBe('C♭ 5 +2¢');
  expect(stepPitchText('440 Hz', 1, 2)).toBe('440 Hz');
});

test('a drawn pitch takes the sign its semitones need: F 4 up a step and a semitone is G♭ 4', () => {
  expect(stepPitchText('F 4', 1, 1)).toBe('G♭ 4');
  expect(stepPitchText('mi 4', 1, 2)).toBe('fa♯ 4');
});

test('a sign past a double sharp names the pitch by the next letter instead', () => {
  expect(stepPitchText('C♯♯ 4', 1, 3)).toBe('E♯ 4');
});
