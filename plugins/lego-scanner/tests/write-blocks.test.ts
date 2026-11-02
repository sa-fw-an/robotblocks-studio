import { expect, test } from 'vitest';
import { noteBlocks } from '../write-blocks';

const SOL_4 = { name: 'sol', octave: 4 };
const MI_4 = { name: 'mi', octave: 4 };

function pitchBlock(pitch: { name: string; octave: number }) {
  return { name: 'music.pitch', slots: { pitch } };
}

test('one note lasting three columns is a 3/8 note, and the empty end is a rest', () => {
  const blocks = noteBlocks([{ row: 0, start: 0, length: 3 }], [SOL_4], 4);

  expect(blocks).toEqual([
    { name: 'music.note', slots: { value: '3/8' }, inside: { do: [pitchBlock(SOL_4)] } },
    { name: 'music.note', slots: { value: '1/8' }, inside: { do: [{ name: 'music.rest' }] } },
  ]);
});

test('a rest before the first note fills the columns until it starts', () => {
  const blocks = noteBlocks([{ row: 0, start: 2, length: 2 }], [SOL_4], 4);

  expect(blocks.map((block) => block.slots?.value)).toEqual(['1/4', '1/4']);
  expect(blocks[0]?.inside?.do).toEqual([{ name: 'music.rest' }]);
});

test('notes in two rows that start together play together as one note', () => {
  const notes = [
    { row: 0, start: 0, length: 2 },
    { row: 1, start: 0, length: 2 },
  ];

  expect(noteBlocks(notes, [SOL_4, MI_4], 2)).toEqual([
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

  const blocks = noteBlocks(notes, [SOL_4, MI_4], 4);

  expect(blocks.map((block) => block.slots?.value)).toEqual(['1/4', '1/4']);
  expect(blocks[1]?.inside?.do).toEqual([pitchBlock(SOL_4)]);
});

test('a note as long as eight columns is a whole note, saved as the number 1', () => {
  const blocks = noteBlocks([{ row: 0, start: 0, length: 8 }], [SOL_4], 8);

  expect(blocks[0]?.slots?.value).toBe(1);
});
