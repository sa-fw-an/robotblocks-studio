import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { barLines } from '../bars';
import { noteHead } from '../note-heads';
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

test('a note value gives its head: the plain value that fits, and its dots', () => {
  expect(noteHead(makeFraction(1, 1))).toEqual({ valueBottom: 1, dots: 0 });
  expect(noteHead(makeFraction(1, 2))).toEqual({ valueBottom: 2, dots: 0 });
  expect(noteHead(makeFraction(1, 16))).toEqual({ valueBottom: 16, dots: 0 });
  expect(noteHead(makeFraction(3, 8))).toEqual({ valueBottom: 4, dots: 1 });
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

test('a pitch thousands of steps above or below the staff has at most 100 ledger lines', () => {
  expect(ledgerSteps(100_000, 'treble')).toHaveLength(100);
  expect(ledgerSteps(-100_000, 'treble')).toHaveLength(100);
});
