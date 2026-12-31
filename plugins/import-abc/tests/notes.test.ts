import { expect, test } from 'vitest';
import { notesOf, readSongs } from './read-tune';

// A tune header in C major with eighth notes as the unit, before the music of each test.
function tune(music: string, key = 'C'): string {
  return `X:1\nT:Test\nM:4/4\nL:1/8\nK:${key}\n${music}\n`;
}

test('a length after a note multiplies the unit: 2, /2, 3/2, / and //', () => {
  expect(notesOf(tune('C2 D/2 E3/2 F/ G//'))).toEqual([
    'C4 0 1/4',
    'D4 1/4 1/16',
    'E4 5/16 3/16',
    'F4 1/2 1/16',
    'G4 9/16 1/32',
  ]);
});

test("capitals are octave 4, small letters octave 5, and ' and , move an octave", () => {
  expect(notesOf(tune("C, C c c'"))).toEqual([
    'C3 0 1/8',
    'C4 1/8 1/8',
    'C5 1/4 1/8',
    'C6 3/8 1/8',
  ]);
});

test('the key signature sharpens its letters in every octave', () => {
  expect(notesOf(tune('F c f', 'D'))).toEqual(['F#4 0 1/8', 'C#5 1/8 1/8', 'F#5 1/4 1/8']);
});

test('an accidental holds to the bar line for its letter and octave only', () => {
  expect(notesOf(tune('^F F f | F'))).toEqual([
    'F#4 0 1/8',
    'F#4 1/8 1/8',
    'F5 1/4 1/8',
    'F4 3/8 1/8',
  ]);
});

test('a natural cancels the key signature until the bar line', () => {
  expect(notesOf(tune('=F F | F', 'G'))).toEqual(['F4 0 1/8', 'F4 1/8 1/8', 'F#4 1/4 1/8']);
});

test('a tie carries its accidental across the bar line to the tied note only', () => {
  expect(notesOf(tune('^F2- | F2 F2'))).toEqual(['F#4 0 1/4 tied', 'F#4 1/4 1/4', 'F4 1/2 1/4']);
});

test('double sharps and double flats are spelled with two signs', () => {
  expect(notesOf(tune('^^F __B'))).toEqual(['F##4 0 1/8', 'Bbb4 1/8 1/8']);
});

// The keys of a tune's first part, 60 for middle C and 60.5 a quarter tone above it.
function keysOf(text: string): number[] {
  return (readSongs(text)[0]?.song.parts[0]?.notes ?? []).map((note) => note.key);
}

test('^/ and _/ are a quarter tone up and down, and hold to the bar line like any accidental', () => {
  expect(keysOf(tune('^/C _/D ^3/2C _3/2E'))).toEqual([60.5, 61.5, 61.5, 62.5]);
  expect(keysOf(tune('^/C C | C'))).toEqual([60.5, 60.5, 60]);
  expect(notesOf(tune('^/C/ D'))[1]).toBe('D4 1/16 1/8');
});

test('> dots the note before and halves the note after, < the other way round, and >> dots twice', () => {
  expect(notesOf(tune('A>B c<d A>>B'))).toEqual([
    'A4 0 3/16',
    'B4 3/16 1/16',
    'C5 1/4 1/16',
    'D5 5/16 3/16',
    'A4 1/2 7/32',
    'B4 23/32 1/32',
  ]);
});

test('rests z and x take time and play nothing, and Z2 rests for two whole bars', () => {
  expect(notesOf(tune('C z2 x D'))).toEqual(['C4 0 1/8', 'D4 1/2 1/8']);
  expect(notesOf(tune('Z2 | C'))).toEqual(['C4 2 1/8']);
});

test('a chord sounds its notes together, as long as its first note, times its own length', () => {
  expect(notesOf(tune('[CEG]2 [C2E]'))).toEqual([
    'C4 0 1/4',
    'E4 0 1/4',
    'G4 0 1/4',
    'C4 1/4 1/4',
    'E4 1/4 1/4',
  ]);
});

test('a tie inside a chord ties only its own pitch; a tie after the chord ties all', () => {
  expect(notesOf(tune('[C-E] [CE]- [CE]'))).toEqual([
    'C4 0 1/8 tied',
    'E4 0 1/8',
    'C4 1/8 1/8 tied',
    'E4 1/8 1/8 tied',
    'C4 1/4 1/8',
    'E4 1/4 1/8',
  ]);
});

test('(3 fits three notes in the time of two, (p:q:r names all its counts, and (5 in 6/8 fits three', () => {
  expect(notesOf(tune('(3CDE F'))).toEqual([
    'C4 0 1/12',
    'D4 1/12 1/12',
    'E4 1/6 1/12',
    'F4 1/4 1/8',
  ]);
  expect(notesOf(tune('(3:2:2C2D E'))).toEqual(['C4 0 1/6', 'D4 1/6 1/12', 'E4 1/4 1/8']);
  const sixEight = 'X:1\nM:6/8\nL:1/8\nK:C\n(5CDEFG\n';
  expect(notesOf(sixEight).map((note) => note.split(' ')[2])).toEqual(Array(5).fill('3/40'));
});

test('& starts more notes from the start of the bar', () => {
  expect(notesOf(tune('C2 D2 & E4 | F'))).toEqual([
    'C4 0 1/4',
    'D4 1/4 1/4',
    'E4 0 1/2',
    'F4 1/2 1/8',
  ]);
});

test('comments, decorations, annotations, chord names, slurs and lyrics take no time', () => {
  const music = 'C !trill! D "Am" E F (G A) .B ~c T d % a comment F F\nw: la la\nE';

  expect(notesOf(tune(music)).map((note) => note.split(' ')[0])).toEqual([
    'C4',
    'D4',
    'E4',
    'F4',
    'G4',
    'A4',
    'B4',
    'C5',
    'D5',
    'E4',
  ]);
});

test('a slashed grace note plays at the start of its main note, which plays the rest, also when > lengthens it', () => {
  expect(notesOf(tune('{/g}A2 B'))).toEqual(['G5 0 1/32', 'A4 1/32 7/32', 'B4 1/4 1/8']);
  expect(notesOf(tune('{/g}A>B'))).toEqual(['G5 0 3/64', 'A4 3/64 9/64', 'B4 3/16 1/16']);
});

test('grace notes take the key signature, and may lead to a chord', () => {
  expect(notesOf(tune('{gf}[AC]2', 'G'))).toEqual([
    'G5 0 1/16',
    'F#5 1/16 1/16',
    'A4 1/8 1/8',
    'C4 1/8 1/8',
  ]);
});

test('grace notes before a rest are left out', () => {
  expect(notesOf(tune('{g}z A'))).toEqual(['A4 1/8 1/8']);
});
