import { expect, test } from 'vitest';
import { drumOnStaff } from '../staff-drums';
import { writtenPitch } from '../written-pitch';

test('F sharp 4 is MIDI key 66, spelled fa sharp', () => {
  expect(writtenPitch('F', 1, 4)).toEqual({ key: 66, pitch: { name: 'fa#', octave: 4 } });
});

test('B sharp 3 sounds as middle C but keeps its spelling and octave', () => {
  expect(writtenPitch('B', 1, 3)).toEqual({ key: 60, pitch: { name: 'ti#', octave: 3 } });
});

test('a double flat is spelled with two flats', () => {
  expect(writtenPitch('e', -2, 5)).toEqual({ key: 74, pitch: { name: 'mibb', octave: 5 } });
});

test('a quarter tone sounds at the nearest key, with no spelling', () => {
  expect(writtenPitch('C', 0.5, 4)).toEqual({ key: 61 });
});

test('an unknown letter is no pitch', () => {
  expect(writtenPitch('H', 0, 4)).toBeUndefined();
});

test('the drum staff reads by the standard drum key: a cross on C5 is the clap, a round head the snare', () => {
  expect(drumOnStaff('C', 5, 'x')).toBe('clap');
  expect(drumOnStaff('C', 5, 'normal')).toBe('snare');
  expect(drumOnStaff('G', 5, 'normal')).toBe('hi-hat');
  expect(drumOnStaff('D', 3, 'normal')).toBe('kick');
});

test('the drum staff reads the pedal hi-hat below it, and the low and high toms', () => {
  expect(drumOnStaff('D', 4, 'x')).toBe('pedal-hi-hat');
  expect(drumOnStaff('B', 4, 'normal')).toBe('low-tom');
  expect(drumOnStaff('E', 5, 'normal')).toBe('high-tom');
  expect(drumOnStaff('E', 5, 'triangle')).toBe('cow-bell');
});

test('a drum with no head reads as the first sound at its place', () => {
  expect(drumOnStaff('C', 5, '')).toBe('snare');
  expect(drumOnStaff('E', 5, '')).toBe('cow-bell');
});
