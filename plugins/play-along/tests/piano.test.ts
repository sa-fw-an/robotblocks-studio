import { expect, test } from 'vitest';
import { computerKeyName, computerKeyStep, nearestOctave, pianoFor } from '../piano';
import { noteAt } from './make-song';

function rangeOf(keys: number[]): [number | undefined, number | undefined] {
  const piano = pianoFor(keys.map((key) => noteAt(0, key)));
  return [piano.keys[0]?.key, piano.keys.at(-1)?.key];
}

test('the piano reaches from the C or F below the lowest note to the B or E above the highest', () => {
  expect(rangeOf([50, 55])).toEqual([48, 59]);
  expect(rangeOf([54, 61])).toEqual([53, 64]);
  expect(rangeOf([48])).toEqual([48, 59]);
});

test('with no notes the piano is one octave from middle C', () => {
  expect(rangeOf([])).toEqual([48, 59]);
});

test('black keys sit between their white neighbours', () => {
  const { keys, whiteCount } = pianoFor([noteAt(0, 48)]);

  expect(whiteCount).toBe(7);
  expect(keys[1]).toMatchObject({ key: 49, isBlack: true });
  expect((keys[1]?.left ?? 0) + (keys[1]?.width ?? 0) / 2).toBeCloseTo(1);
  expect(keys[4]).toMatchObject({ key: 52, isBlack: false, left: 2 });
});

test('the letters play from C as on a piano, and name the keys the same way in every octave', () => {
  expect(['KeyA', 'KeyW', 'KeyD', 'KeyJ', 'KeyK'].map(computerKeyStep)).toEqual([0, 1, 4, 11, 12]);
  expect(computerKeyStep('KeyZ')).toBeUndefined();
  expect([48, 61, 71].map(computerKeyName)).toEqual(['A', 'W', 'J']);
});

test('a letter sounds in the octave nearest to where the song plays', () => {
  expect(nearestOctave(0, 48)).toBe(48);
  expect(nearestOctave(0, 58)).toBe(60);
  expect(nearestOctave(11, 48)).toBe(47);
  expect(nearestOctave(12, 24)).toBe(24);
});
