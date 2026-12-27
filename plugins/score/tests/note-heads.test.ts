import { fractionToNumber, makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { noteHeadsFor, restHeadsFor } from '../note-heads';

function heads(top: number, bottom: number): string[] {
  return noteHeadsFor(makeFraction(top, bottom)).map(
    (head) => `1/${String(head.value.bottom)}${'.'.repeat(head.dots)}`,
  );
}

test('a plain value is one note head', () => {
  expect(heads(1, 4)).toEqual(['1/4']);
});

test('3/8 is a dotted quarter note', () => {
  expect(heads(3, 8)).toEqual(['1/4.']);
});

test('5/16 is a quarter note tied to a sixteenth, longest first', () => {
  expect(heads(5, 16)).toEqual(['1/4', '1/16']);
});

test('two whole notes are a dotted whole note tied to a half: no head is longer than a whole note', () => {
  expect(heads(2, 1)).toEqual(['1/1.', '1/2']);
});

test('a length that never splits evenly still ends, and is as long as it should be', () => {
  const heads = noteHeadsFor(makeFraction(123_456_789, 1_000_000_000));

  const total = heads.reduce((sum, head) => sum + fractionToNumber(head.length), 0);
  expect(total).toBeCloseTo(0.123456789, 5);
  expect(heads.length).toBeLessThan(20);
});

test('a rest that starts after a tuplet, off every beat, is one plain rest', () => {
  const [head, ...others] = restHeadsFor(makeFraction(1, 12), makeFraction(1, 2));

  expect(head?.value).toEqual(makeFraction(1, 2));
  expect(others).toEqual([]);
});
