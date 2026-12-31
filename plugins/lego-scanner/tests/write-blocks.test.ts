import { expect, test } from 'vitest';
import { spellRows, tiedNoteBlocks } from '../write-blocks';
import type { MusicKeyService, MusicPitchesService } from '../../music/services';
import type { GridNote } from '../grid-notes';
import type { Pitch, Row } from '../write-blocks';

const SOL_4 = { name: 'sol', octave: 4 };
const MI_4 = { name: 'mi', octave: 4 };

function pitchBlock(pitch: Pitch) {
  return { name: 'music.pitch', slots: { pitch } };
}

// The note blocks inside the tie.
function noteBlocksOf(notes: GridNote[], rows: Row[], columnCount: number) {
  return tiedNoteBlocks(notes, rows, columnCount).flatMap((tie) => tie.inside?.do ?? []);
}

test('the note blocks sit inside a tie, so a note cut by shorter ones is held, not struck again', () => {
  const ties = tiedNoteBlocks([{ row: 0, start: 0, length: 1 }], [SOL_4], 1);

  expect(ties).toEqual([
    {
      name: 'music.tie',
      inside: {
        do: [{ name: 'music.note', slots: { value: '1/8' }, inside: { do: [pitchBlock(SOL_4)] } }],
      },
    },
  ]);
});

test('one note lasting three columns is a 3/8 note, and the empty end is a rest', () => {
  const blocks = noteBlocksOf([{ row: 0, start: 0, length: 3 }], [SOL_4], 4);

  expect(blocks).toEqual([
    { name: 'music.note', slots: { value: '3/8' }, inside: { do: [pitchBlock(SOL_4)] } },
    { name: 'music.note', slots: { value: '1/8' }, inside: { do: [{ name: 'music.rest' }] } },
  ]);
});

test('a rest before the first note fills the columns until it starts', () => {
  const blocks = noteBlocksOf([{ row: 0, start: 2, length: 2 }], [SOL_4], 4);

  expect(blocks.map((block) => block.slots?.value)).toEqual(['1/4', '1/4']);
  expect(blocks[0]?.inside?.do).toEqual([{ name: 'music.rest' }]);
});

test('notes in two rows that start together play together as one note', () => {
  const notes = [
    { row: 0, start: 0, length: 2 },
    { row: 1, start: 0, length: 2 },
  ];

  expect(noteBlocksOf(notes, [SOL_4, MI_4], 2)).toEqual([
    {
      name: 'music.note',
      slots: { value: '1/4' },
      inside: { do: [pitchBlock(SOL_4), pitchBlock(MI_4)] },
    },
  ]);
});

test('a note that overlaps a shorter one is cut where the shorter one ends', () => {
  const notes = [
    { row: 0, start: 0, length: 4 },
    { row: 1, start: 0, length: 2 },
  ];

  const blocks = noteBlocksOf(notes, [SOL_4, MI_4], 4);

  expect(blocks.map((block) => block.slots?.value)).toEqual(['1/4', '1/4']);
  expect(blocks[1]?.inside?.do).toEqual([pitchBlock(SOL_4)]);
});

test('a note as long as eight columns is a whole note, saved as the number 1', () => {
  const blocks = noteBlocksOf([{ row: 0, start: 0, length: 8 }], [SOL_4], 8);

  expect(blocks[0]?.slots?.value).toBe(1);
});

test('a long drum brick is one hit, and a hit under a held note begins a new tie', () => {
  const notes = [
    { row: 0, start: 0, length: 4 },
    { row: 1, start: 2, length: 2 },
  ];

  const ties = tiedNoteBlocks(notes, [SOL_4, { drum: 'kick' }], 4);

  expect(ties.map((tie) => tie.inside?.do?.map((note) => note.inside?.do))).toEqual([
    [[pitchBlock(SOL_4)]],
    [[pitchBlock(SOL_4), { name: 'drums.play-drum', slots: { drum: 'kick' } }]],
  ]);
});

// Stand-ins for music's pitch reader (fixed do) and its key speller, with the project in F major.
const STEPS: Record<string, number> = {
  do: 0,
  re: 2,
  mi: 4,
  fa: 5,
  sol: 7,
  la: 9,
  tib: 10,
  ti: 11,
};
const READER: MusicPitchesService = {
  readPitch: () => undefined,
  semitonesOf: ({ name, octave }) => octave * 12 + (STEPS[name] ?? 0),
  hertzOfSemitones: (semitones) => semitones,
  hertzOf: () => undefined,
};
const F_MAJOR_LETTERS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const F_MAJOR_KEY: MusicKeyService = {
  scaleNotes: () => [],
  spellPitch: () => ({ name: 'do', octave: 4 }),
  spellInProjectKey: (semitones) => ({
    name: F_MAJOR_LETTERS[semitones % 12] ?? 'C',
    octave: Math.floor(semitones / 12),
  }),
  // In the letters style, as a person who picked letters reads it, like `B♭ 4`.
  pitchWordsInProjectKey: (semitones) =>
    `${(F_MAJOR_LETTERS[semitones % 12] ?? 'C').replace('b', '♭')} ${String(Math.floor(semitones / 12))}`,
  listenToKeyChanges: () => () => undefined,
  spellingNow: () => '',
};

test('in F major the row of ti flat is saved as B flat, in letters', () => {
  expect(spellRows([{ name: 'tib', octave: 4 }], READER, F_MAJOR_KEY)).toEqual([
    { name: 'Bb', octave: 4 },
  ]);
});

// With movable do on in F major, a letter stays put and a syllable moves up 5 semitones, do being F.
function movableDoSemitones(pitch: Row): number {
  if ('drum' in pitch) throw new Error('A drum has no semitones');
  const letter = F_MAJOR_LETTERS.indexOf(pitch.name);
  if (letter !== -1) return pitch.octave * 12 + letter;
  return (READER.semitonesOf(pitch) ?? 0) + 5;
}

test('with movable do on, each saved pitch plays the pitch the scanner previewed', () => {
  const rows = [SOL_4, { name: 'fa', octave: 4 }];

  const saved = spellRows(rows, READER, F_MAJOR_KEY);

  expect(saved.map(movableDoSemitones)).toEqual(rows.map((row) => READER.semitonesOf(row)));
});
