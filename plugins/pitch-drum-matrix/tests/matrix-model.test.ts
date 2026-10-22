import { expect, test } from 'vitest';
import type { FoundBlock } from '../../tools/services';
import { clearMarks, markCell, matrixBlocks, readMatrix } from '../matrix-model';
import { pitchHertz } from '../matrix-sounds';

const SETUP: FoundBlock[] = [
  { id: 'b1', block: { name: 'music.pitch', slots: { pitch: { name: 'do', octave: 4 } } } },
  { id: 'b2', block: { name: 'drums.play-drum', slots: { drum: 'tom' } } },
  { id: 'b3', block: { name: 'music.pitch', slots: { pitch: { name: 'G#', octave: 3 } } } },
  { id: 'b4', block: { name: 'drums.play-drum', slots: { drum: 'tom' } } },
];

test('pitch blocks are the rows and play-drum blocks the columns, each drum once', () => {
  const matrix = readMatrix(SETUP);

  expect(matrix.pitches).toEqual([
    { name: 'do', octave: 4 },
    { name: 'G#', octave: 3 },
  ]);
  expect(matrix.drums).toEqual(['tom']);
});

test('with nothing inside, the matrix starts with v3’s three pitches and three drums', () => {
  const matrix = readMatrix([]);

  expect(matrix.pitches.map((pitch) => pitch.name)).toEqual(['sol', 'mi', 're']);
  expect(matrix.drums).toEqual(['kick', 'snare', 'ride-bell']);
});

test('a pitch plays one drum: marking another cell in its row moves the mark, and marking it again clears it', () => {
  const kicked = markCell(readMatrix([]), 0, 'kick');
  const snared = markCell(kicked, 0, 'snare');

  expect(snared.drumOfRow).toEqual(['snare', undefined, undefined]);
  expect(markCell(snared, 0, 'snare').drumOfRow).toEqual([undefined, undefined, undefined]);
});

test('Clear clears every mark and keeps the rows', () => {
  const cleared = clearMarks(markCell(readMatrix([]), 2, 'kick'));

  expect(cleared.drumOfRow).toEqual([undefined, undefined, undefined]);
  expect(cleared.pitches).toHaveLength(3);
});

test('each marked row becomes a set-drum holding a 1/4 note of its pitch', () => {
  const matrix = markCell(readMatrix([]), 1, 'kick');

  expect(matrixBlocks(matrix)).toEqual([
    {
      name: 'drums.set-drum',
      slots: { drum: 'kick' },
      inside: {
        do: [
          {
            name: 'music.note',
            slots: { value: '1/4' },
            inside: { do: [{ name: 'music.pitch', slots: { pitch: { name: 'mi', octave: 4 } } }] },
          },
        ],
      },
    },
  ]);
});

test('pitch previews are equal temperament from A4 at 440 Hz, in letters or solfège', () => {
  expect(pitchHertz({ name: 'la', octave: 4 })).toBe(440);
  expect(pitchHertz({ name: 'Bb', octave: 4 })).toBeCloseTo(466.16, 2);
  expect(pitchHertz({ name: 'pa', octave: 4 })).toBeUndefined();
});
