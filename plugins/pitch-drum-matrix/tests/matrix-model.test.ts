import { expect, test } from 'vitest';
import type { FoundBlock } from '../../tools/services';
import type { Matrix } from '../matrix-model';
import { clearMarks, markCell, matrixBlocks, readMatrix } from '../matrix-model';
import { F_MAJOR_KEY, movableDoSemitones, PITCHES } from './pitches-stand-in';

const SPELLER = { pitches: PITCHES, key: F_MAJOR_KEY };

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

test('with nothing inside, the matrix starts with three pitches and three drums', () => {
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

test('each marked row becomes a set-drum holding a 1/4 note of its pitch, in letters', () => {
  const matrix = markCell(readMatrix([]), 1, 'kick');

  expect(matrixBlocks(matrix, SPELLER)).toEqual([
    {
      name: 'drums.set-drum',
      slots: { drum: 'kick' },
      inside: {
        do: [
          {
            name: 'music.note',
            slots: { value: '1/4' },
            inside: { do: [{ name: 'music.pitch', slots: { pitch: { name: 'E', octave: 4 } } }] },
          },
        ],
      },
    },
  ]);
});

// The pitch inside the note of the first set-drum the matrix writes.
function firstPitch(matrix: Matrix) {
  return matrixBlocks(matrix, SPELLER)[0]?.inside?.do?.[0]?.inside?.do?.[0]?.slots?.pitch;
}

test('in F major a black-key row is written as B flat, not la sharp', () => {
  const setup: FoundBlock[] = [
    { id: 'b1', block: { name: 'music.pitch', slots: { pitch: { name: 'la#', octave: 4 } } } },
  ];

  expect(firstPitch(markCell(readMatrix(setup), 0, 'kick'))).toEqual({ name: 'Bb', octave: 4 });
});

test('with movable do on, a written row plays the pitch the matrix previewed', () => {
  const matrix = markCell(readMatrix([]), 0, 'kick');

  expect(movableDoSemitones(firstPitch(matrix))).toBe(
    PITCHES.semitonesOf({ name: 'sol', octave: 4 }),
  );
});
