import { expect, test } from 'vitest';
import { keySignature } from '../key-signature';

test('a key signature counts sharps up and flats down', () => {
  expect(keySignature('Bb', 'major').fifths).toBe(-2);
  expect(keySignature('F#', 'major').fifths).toBe(6);
  expect(keySignature('A', 'minor').fifths).toBe(0);
});

test('a mode sheet music has no name for is written as its minor or major key, and a church mode keeps its name', () => {
  expect(keySignature('D', 'harmonic-minor')).toMatchObject({ mode: 'minor', fifths: -1 });
  expect(keySignature('C', 'chromatic')).toMatchObject({ mode: 'major', fifths: 0 });
  expect(keySignature('D', 'dorian')).toMatchObject({ mode: 'dorian', fifths: 0 });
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

test('a key past seven sharps or flats is written as the key that sounds the same', () => {
  const written = (tonic: string, mode = 'major') => {
    const signature = keySignature(tonic, mode);
    return [signature.tonic.step, signature.tonic.alter, signature.fifths];
  };

  expect(written('G#')).toEqual(['A', -1, -4]);
  expect(written('D#')).toEqual(['E', -1, -3]);
  expect(written('A#')).toEqual(['B', -1, -2]);
  expect(written('Fb')).toEqual(['E', 0, 4]);
  expect(written('Db', 'minor')).toEqual(['C', 1, 4]);
});
