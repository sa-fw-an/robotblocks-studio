import { expect, test } from 'vitest';
import { keySignature } from '../key-signature';

test('a key signature counts sharps up and flats down', () => {
  expect(keySignature('Bb', 'major').fifths).toBe(-2);
  expect(keySignature('F#', 'major').fifths).toBe(6);
  expect(keySignature('A', 'minor').fifths).toBe(0);
  expect(keySignature('D', 'dorian').fifths).toBe(0);
});

test('a mode sheet music has no name for takes the signature of its minor or major key', () => {
  expect(keySignature('D', 'harmonic-minor').fifths).toBe(-1);
  expect(keySignature('C', 'chromatic').fifths).toBe(0);
});

test('a mode sheet music has no name for is written as major or minor, and a church mode keeps its name', () => {
  expect(keySignature('D', 'harmonic-minor').mode).toBe('minor');
  expect(keySignature('C', 'chromatic').mode).toBe('major');
  expect(keySignature('D', 'dorian').mode).toBe('dorian');
});

test('a minor mode whose name does not say minor is written in its minor key: A ethiopian is A minor', () => {
  expect(keySignature('A', 'ethiopian')).toEqual({
    tonic: { step: 'A', alter: 0 },
    mode: 'minor',
    fifths: 0,
  });
  expect(keySignature('E', 'minyo').fifths).toBe(1);
  expect(keySignature('C', 'hungarian').fifths).toBe(-3);
});

test('a key past seven sharps or flats takes the signature of the key that sounds the same', () => {
  expect(keySignature('G#', 'major').fifths).toBe(-4);
  expect(keySignature('Fb', 'major').fifths).toBe(4);
  expect(keySignature('D#', 'major').fifths).toBe(-3);
});

test('a key past seven sharps or flats is written as the key that sounds the same', () => {
  expect(keySignature('G#', 'major').tonic).toEqual({ step: 'A', alter: -1 });
  expect(keySignature('A#', 'major').tonic).toEqual({ step: 'B', alter: -1 });
  expect(keySignature('Db', 'minor')).toEqual({
    tonic: { step: 'C', alter: 1 },
    mode: 'minor',
    fifths: 4,
  });
  expect(keySignature('Fb', 'major').tonic).toEqual({ step: 'E', alter: 0 });
});
