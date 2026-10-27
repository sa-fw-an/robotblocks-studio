import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { noteHeadsFor } from '../note-heads';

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
