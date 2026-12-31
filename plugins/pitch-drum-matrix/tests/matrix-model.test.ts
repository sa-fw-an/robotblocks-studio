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
  const matrix = readMatrix(SETUP, PITCHES);

  expect(matrix.pitches).toEqual([
    { name: 'do', octave: 4 },
    { name: 'G#', octave: 3 },
  ]);
  expect(matrix.drums).toEqual(['tom']);
});

test('with nothing inside, the matrix starts with three pitches and three drums', () => {
  const matrix = readMatrix([], PITCHES);

  expect(matrix.pitches.map((pitch) => pitch.name)).toEqual(['sol', 'mi', 're']);
  expect(matrix.drums).toEqual(['kick', 'snare', 'ride-bell']);
});

test('a pitch plays one drum: marking another cell in its row moves the mark, and marking it again clears it', () => {
  const kicked = markCell(readMatrix([], PITCHES), 0, 'kick');
  const snared = markCell(kicked, 0, 'snare');

  expect(snared.drumOfRow).toEqual(['snare', undefined, undefined]);
  expect(markCell(snared, 0, 'snare').drumOfRow).toEqual([undefined, undefined, undefined]);
});

test('Clear clears every mark and keeps the rows', () => {
  const cleared = clearMarks(markCell(readMatrix([], PITCHES), 2, 'kick'));

  expect(cleared.drumOfRow).toEqual([undefined, undefined, undefined]);
  expect(cleared.pitches).toHaveLength(3);
});

// map-pitch-to-drum lasts for the rest of the stack, so every later note of the pitch plays the drum.
test('each marked row becomes a map-pitch-to-drum holding its pitch, in letters', () => {
  const matrix = markCell(readMatrix([], PITCHES), 1, 'kick');

  expect(matrixBlocks(matrix, SPELLER)).toEqual([
    {
      name: 'drums.map-pitch-to-drum',
      slots: { drum: 'kick' },
      inside: { do: [{ name: 'music.pitch', slots: { pitch: { name: 'E', octave: 4 } } }] },
    },
  ]);
});

// The pitch inside the first map-pitch-to-drum the matrix writes.
function firstPitch(matrix: Matrix) {
  return matrixBlocks(matrix, SPELLER)[0]?.inside?.do?.[0]?.slots?.pitch;
}

test('in F major a black-key row is written as B flat, not la sharp', () => {
  const setup: FoundBlock[] = [
    { id: 'b1', block: { name: 'music.pitch', slots: { pitch: { name: 'la#', octave: 4 } } } },
  ];

  expect(firstPitch(markCell(readMatrix(setup, PITCHES), 0, 'kick'))).toEqual({
    name: 'Bb',
    octave: 4,
  });
});

test('with movable do on, a written row plays the pitch the matrix previewed', () => {
  const matrix = markCell(readMatrix([], PITCHES), 0, 'kick');

  expect(movableDoSemitones(firstPitch(matrix))).toBe(
    PITCHES.semitonesOf({ name: 'sol', octave: 4 }),
  );
});
