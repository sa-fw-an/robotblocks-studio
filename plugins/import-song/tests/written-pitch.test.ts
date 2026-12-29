import { expect, test } from 'vitest';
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

test('a quarter tone is written at its whole sharps or flats, with the rest as its offset', () => {
  const pitch = { name: 'do', octave: 4 };
  expect(writtenPitch('C', 0.5, 4)).toEqual({ key: 60.5, pitch, offset: 0.5 });
  const flat = { name: 'mib', octave: 4 };
  expect(writtenPitch('E', -1.5, 4)).toEqual({ key: 62.5, pitch: flat, offset: -0.5 });
});

test('a triple sharp has its key and no spelling', () => {
  expect(writtenPitch('C', 3, 4)).toEqual({ key: 63 });
});

test('an unknown letter is no pitch', () => {
  expect(writtenPitch('H', 0, 4)).toBeUndefined();
});
