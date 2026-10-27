import { isPlainObject } from '@rbs/plugin-api';
import type { ProjectSlotValue } from '@rbs/plugin-api';
import type { FoundBlock, NewBlock } from '../tools/services';

/** A pitch as music saves it, like `{ name: 'sol', octave: 4 }`. */
export type MatrixPitch = { name: string; octave: number };

/** The matrix: a row for each pitch, a column for each drum, and the drum each row plays, by row. */
export type Matrix = { pitches: MatrixPitch[]; drums: string[]; drumOfRow: (string | undefined)[] };

// v3's matrix block starts with these inside it (WidgetBlocks.js pitchdrummatrix).
const DEFAULT_PITCHES: MatrixPitch[] = [
  { name: 'sol', octave: 4 },
  { name: 'mi', octave: 4 },
  { name: 're', octave: 4 },
];
const DEFAULT_DRUMS = ['kick', 'snare', 'ride-bell'];

function readPitch(value: ProjectSlotValue | undefined): MatrixPitch[] {
  const pitch: Record<string, unknown> = isPlainObject(value) ? value : {};
  const { name, octave } = pitch;
  return typeof name === 'string' && typeof octave === 'number' ? [{ name, octave }] : [];
}

/** The matrix from the tool block: its `pitch` blocks are the rows and its `play-drum` blocks the columns (04 §11.4). */
export function readMatrix(setup: readonly FoundBlock[]): Matrix {
  const pitches = setup
    .filter((found) => found.block.name === 'music.pitch')
    .flatMap((found) => readPitch(found.block.slots?.pitch));
  const drums = setup
    .filter((found) => found.block.name === 'drums.play-drum')
    .map((found) => found.block.slots?.drum)
    .filter((drum) => typeof drum === 'string');
  const rows = pitches.length > 0 ? pitches : DEFAULT_PITCHES;
  return {
    pitches: rows,
    drums: drums.length > 0 ? [...new Set(drums)] : DEFAULT_DRUMS,
    drumOfRow: rows.map(() => undefined),
  };
}

/** Marks a cell: each pitch plays one drum, so a row keeps only its newest drum. Marking it again clears the row. */
export function markCell(matrix: Matrix, row: number, drum: string): Matrix {
  const drumOfRow = matrix.drumOfRow.map((old, index) => {
    if (index !== row) return old;
    return old === drum ? undefined : drum;
  });
  return { ...matrix, drumOfRow };
}

/** Clears every mark, keeping the rows and columns. */
export function clearMarks(matrix: Matrix): Matrix {
  return { ...matrix, drumOfRow: matrix.pitches.map(() => undefined) };
}

/** For each row with a drum: `set-drum` holding a 1/4 note of the row's pitch, so the pitch plays as its drum. */
export function matrixBlocks(matrix: Matrix): NewBlock[] {
  return matrix.pitches.flatMap((pitch, row) => {
    const drum = matrix.drumOfRow[row];
    if (drum === undefined) return [];
    const note = {
      name: 'music.note',
      slots: { value: '1/4' },
      inside: { do: [{ name: 'music.pitch', slots: { pitch: { ...pitch } } }] },
    };
    return [{ name: 'drums.set-drum', slots: { drum }, inside: { do: [note] } }];
  });
}
