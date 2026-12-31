import { expect, test } from 'vitest';
import { writtenPitch } from '../written-pitch';

test('a letter, its sharps or flats and its octave give the MIDI key, and keep their spelling', () => {
  expect(writtenPitch('F', 1, 4)).toEqual({ key: 66, pitch: { name: 'fa#', octave: 4 } });
  expect(writtenPitch('B', 1, 3)).toEqual({ key: 60, pitch: { name: 'ti#', octave: 3 } });
  expect(writtenPitch('e', -2, 5)).toEqual({ key: 74, pitch: { name: 'mibb', octave: 5 } });
});

test('a quarter tone is written at its whole sharps or flats, with the rest as its offset', () => {
  const pitch = { name: 'do', octave: 4 };
  expect(writtenPitch('C', 0.5, 4)).toEqual({ key: 60.5, pitch, offset: 0.5 });
  const flat = { name: 'mib', octave: 4 };
  expect(writtenPitch('E', -1.5, 4)).toEqual({ key: 62.5, pitch: flat, offset: -0.5 });
});

test('a triple sharp has its key and no spelling, and an unknown letter is no pitch', () => {
  expect(writtenPitch('C', 3, 4)).toEqual({ key: 63 });
  expect(writtenPitch('H', 0, 4)).toBeUndefined();
});
