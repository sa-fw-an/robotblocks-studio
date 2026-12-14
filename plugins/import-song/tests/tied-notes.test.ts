import { fractionToText, readFraction } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { ImportedNote } from '../services';
import { joinTies } from '../tied-notes';

function time(text: string): Fraction {
  const fraction = readFraction(text);
  if (fraction === undefined) throw new Error(`${text} is not a fraction`);
  return fraction;
}

function note(key: number, start: string, length: string, isTiedToNext = false): ImportedNote {
  return { key, start: time(start), length: time(length), isTiedToNext };
}

// Each note of the song's one part as "key start length".
function joined(notes: ImportedNote[]): string[] {
  const song = joinTies({
    changes: [],
    parts: [{ name: '', instrument: 'sound.piano', isDrums: false, notes }],
  });
  return (song.parts[0]?.notes ?? []).map(
    (each) => `${String(each.key)} ${fractionToText(each.start)} ${fractionToText(each.length)}`,
  );
}

test('a note tied to the next note of its key becomes one long note', () => {
  expect(joined([note(60, '0', '3/4', true), note(60, '3/4', '1/2')])).toEqual(['60 0 5/4']);
});

test('a chain of ties becomes one note', () => {
  const notes = [note(60, '0', '1/4', true), note(60, '1/4', '1/4', true), note(60, '1/2', '1/4')];

  expect(joined(notes)).toEqual(['60 0 3/4']);
});

test('in a chord, only the tied pitch is joined', () => {
  const notes = [
    note(60, '0', '1/2', true),
    note(64, '0', '1/2'),
    note(60, '1/2', '1/2'),
    note(64, '1/2', '1/2'),
  ];

  expect(joined(notes)).toEqual(['60 0 1', '64 0 1/2', '64 1/2 1/2']);
});

test('a tie into nothing leaves the note as it is', () => {
  expect(joined([note(60, '0', '1/4', true), note(62, '1/4', '1/4')])).toEqual([
    '60 0 1/4',
    '62 1/4 1/4',
  ]);
});

test('a tied note is staccato when its last note is, as sheet music writes it', () => {
  const notes = [note(60, '0', '1/4', true), { ...note(60, '1/4', '1/4'), isStaccato: true }];

  const song = joinTies({
    changes: [],
    parts: [{ name: '', instrument: 'sound.piano', isDrums: false, notes }],
  });

  expect(song.parts[0]?.notes.map((each) => each.isStaccato)).toEqual([true]);
});
