import { expect, test } from 'vitest';
import { findNextNote, findPlayedNote, markMissed } from '../judge';
import type { NoteResults } from '../judge';
import { noteAt } from './make-song';

const SLACK = 0.2;
const PLAYED = { kind: 'played', late: 0 } as const;

function pressOf(key: number, at: number) {
  return { key, at };
}

function find(
  notes: ReturnType<typeof noteAt>[],
  press: ReturnType<typeof pressOf>,
  results: NoteResults = [],
) {
  return findPlayedNote(notes, results, press, SLACK);
}

test('a press a little early or late plays its note, and one further off plays none', () => {
  const notes = [noteAt(1, 48)];

  expect(find(notes, pressOf(48, 0.81))).toBe(0);
  expect(find(notes, pressOf(48, 1.19))).toBe(0);
  expect(find(notes, pressOf(48, 0.79))).toBeUndefined();
  expect(find(notes, pressOf(48, 1.21))).toBeUndefined();
});

test('a key the song does not ask for plays no note', () => {
  expect(find([noteAt(1, 48)], pressOf(49, 1))).toBeUndefined();
});

test('each key of a chord plays its own note, in any order', () => {
  const notes = [noteAt(1, 48), noteAt(1, 52), noteAt(1, 55)];
  const results: NoteResults = [];

  for (const [key, place] of [
    [55, 2],
    [48, 0],
    [52, 1],
  ] as const) {
    expect(find(notes, pressOf(key, 1), results)).toBe(place);
    results[place] = PLAYED;
  }

  expect(find(notes, pressOf(48, 1), results)).toBeUndefined();
});

test('repeated notes each need a press of their own', () => {
  const notes = [noteAt(1, 48), noteAt(1.3, 48), noteAt(1.6, 48)];
  const results: NoteResults = [];

  for (const [place, at] of [1.02, 1.28, 1.65].entries()) {
    expect(find(notes, pressOf(48, at), results)).toBe(place);
    results[place] = PLAYED;
  }
});

test('a press between two notes on one key plays the nearer one', () => {
  const notes = [noteAt(1, 48), noteAt(1.2, 48)];

  expect(find(notes, pressOf(48, 1.09))).toBe(0);
  expect(find(notes, pressOf(48, 1.11))).toBe(1);
});

test('one press never plays two notes, and a note is never played twice', () => {
  const notes = [noteAt(1, 48)];

  expect(find(notes, pressOf(48, 1), [PLAYED])).toBeUndefined();
});

test('any octave plays the note, both notes of an octave one after the other', () => {
  const notes = [noteAt(1, 36), noteAt(1, 48)];

  expect(find(notes, pressOf(60, 1))).toBe(0);
  expect(find(notes, pressOf(60, 1), [PLAYED])).toBe(1);
  expect(find(notes, pressOf(61, 1))).toBeUndefined();
});

test('of two notes an octave apart, a press plays the one on its very key', () => {
  const notes = [noteAt(1, 36), noteAt(1.01, 48)];

  expect(find(notes, pressOf(48, 1))).toBe(1);
  expect(find(notes, pressOf(36, 1))).toBe(0);
});

test('notes are missed only once they are further back than a late press may be', () => {
  const notes = [noteAt(1, 48), noteAt(1.1, 50), noteAt(2, 52)];
  const results: NoteResults = [undefined, PLAYED, undefined];

  markMissed(notes, results, 1.2, SLACK);
  expect(results[0]).toBeUndefined();
  markMissed(notes, results, 1.35, SLACK);

  expect(results).toEqual([{ kind: 'missed' }, PLAYED, undefined]);
});

test('the next note is the first one neither played nor missed', () => {
  const notes = [noteAt(1, 48), noteAt(2, 50)];

  expect(findNextNote(notes, [PLAYED, undefined])).toBe(notes[1]);
  expect(findNextNote(notes, [PLAYED, { kind: 'missed' }])).toBeUndefined();
});
