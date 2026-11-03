import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { barLines } from '../bars';
import { flagCount, hasStem, isHollow, noteHead } from '../note-heads';
import { chooseClef, ledgerSteps, staffRange, stepY } from '../staff-layout';

const C4 = 28;
const G4 = 32;
const A3 = 26;

test('notes from middle C up use a treble staff, notes up to it a bass staff, and both a grand staff', () => {
  expect(chooseClef([C4, G4])).toBe('treble');
  expect(chooseClef([A3, C4])).toBe('bass');
  expect(chooseClef([A3, G4])).toBe('grand');
});

test('middle C has one ledger line below a treble staff, and A5 one above it', () => {
  expect(ledgerSteps(C4, 'treble')).toEqual([C4]);
  expect(ledgerSteps(40, 'treble')).toEqual([40]);
  expect(ledgerSteps(G4, 'treble')).toEqual([]);
  expect(ledgerSteps(C4, 'grand')).toEqual([C4]);
});

test('a staff is drawn top down, with room above its top line', () => {
  const range = staffRange('treble', [G4]);

  expect(stepY(range, 38)).toBe(16);
  expect(stepY(range, 30)).toBe(48);
});

test('a note value gives its head: hollow for a half, a flag for an eighth, a dot for 3/8', () => {
  const half = noteHead(makeFraction(1, 2));
  const eighth = noteHead(makeFraction(1, 8));
  const dottedQuarter = noteHead(makeFraction(3, 8));

  expect([isHollow(half), hasStem(half), flagCount(half)]).toEqual([true, true, 0]);
  expect([isHollow(eighth), flagCount(eighth)]).toEqual([false, 1]);
  expect(dottedQuarter).toEqual({ valueBottom: 4, dots: 1 });
});

test('a whole note has no stem, and a sixteenth has two flags', () => {
  expect(hasStem(noteHead(makeFraction(1, 1)))).toBe(false);
  expect(flagCount(noteHead(makeFraction(1, 16)))).toBe(2);
});

test('a bar line goes before each note that starts a new bar', () => {
  const notes = [
    { start: 0, bar: 1, room: 0 },
    { start: 1, bar: 1, room: 0 },
    { start: 2, bar: 2, room: 0 },
    { start: 3, bar: 4, room: 20 },
  ];

  expect(barLines(notes)).toEqual([
    { at: 2, bar: 2, room: 0 },
    { at: 3, bar: 4, room: 20 },
  ]);
});
