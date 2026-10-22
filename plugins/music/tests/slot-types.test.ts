import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { readNoteValue } from '../note-value';
import { readPitch } from '../pitch-value';
import { noteValueSlotType } from '../slots/note-value';
import { pitchSlotType, pitchValueType } from '../slots/pitch';

test('a pitch slot shows a saved pitch with ♯ and ♭, and hertz with Hz', () => {
  expect(pitchSlotType.toText({ name: 'fa#', octave: 4 })).toBe('fa♯ 4');
  expect(pitchSlotType.toText(440)).toBe('440 Hz');
  expect(pitchValueType.toText({ name: 'sol', octave: 4 })).toBe('sol 4');
});

test('typed text in a pitch slot is saved in the fixed form, or as hertz', () => {
  expect(pitchSlotType.fromText('Sol♯ 5')).toEqual({ name: 'sol#', octave: 5 });
  expect(pitchSlotType.fromText('G4')).toEqual({ name: 'G', octave: 4 });
  expect(pitchSlotType.fromText('440 Hz')).toBe(440);
  expect(pitchSlotType.fromText('392')).toBe(392);
  expect(pitchSlotType.fromText('loud')).toBeUndefined();
});

test('a pitch reaches a block as a saved pitch, text like C4, or a number of hertz (04 §6.1)', () => {
  expect(readPitch({ name: 'Sol', octave: 4 })).toEqual({ name: 'sol', octave: 4 });
  expect(readPitch('C4')).toEqual({ name: 'C', octave: 4 });
  expect(readPitch(261.6)).toBe(261.6);
  expect(readPitch({ name: 'sol', octave: 4.5 })).toBeUndefined();
  expect(readPitch(true)).toBeUndefined();
});

test('a note value is saved as a fraction slot saves it: whole as a number, else text', () => {
  expect(noteValueSlotType.fromText('2')).toBe(2);
  expect(noteValueSlotType.fromText('1/3')).toBe('1/3');
  expect(noteValueSlotType.fromText('0.25')).toBe('1/4');
  expect(noteValueSlotType.fromText('quick')).toBeUndefined();
  expect(noteValueSlotType.toText('2/8')).toBe('1/4');
});

test('a note value stays an exact fraction, from text, a number or a fraction', () => {
  expect(readNoteValue('1/12')).toEqual(makeFraction(1, 12));
  expect(readNoteValue(0.5)).toEqual(makeFraction(1, 2));
  expect(readNoteValue(makeFraction(3, 8))).toEqual(makeFraction(3, 8));
  expect(readNoteValue('fast')).toBeUndefined();
});
