import { isList, isPlainObject, matchKept } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import type { Matrix, MatrixPitch } from './matrix-model';

function pitchText(pitch: MatrixPitch): string {
  return `${pitch.name} ${String(pitch.octave)}`;
}

/** The marks as the tool window keeps them for its tool block until it opens again. An empty row is kept as ''. */
export function marksToSave(matrix: Matrix): PlainValue {
  return {
    pitches: matrix.pitches.map(pitchText),
    drums: [...matrix.drums],
    drumOfRow: matrix.drumOfRow.map((drum) => drum ?? ''),
  };
}

/** The matrix with the kept marks of the pitches and drums it still has. Another pitch starts empty. */
export function restoreMarks(kept: PlainValue | undefined, setup: Matrix): Matrix {
  // Kept data comes from a project file, so each part is checked before it is used.
  if (!isPlainObject(kept) || !isList(kept.pitches) || !isList(kept.drumOfRow)) return setup;
  const { pitches, drumOfRow } = kept;
  const keptRows = matchKept(pitches.map(String), setup.pitches.map(pitchText));
  return {
    ...setup,
    drumOfRow: keptRows.map((row) =>
      setup.drums.find((drum) => row !== undefined && drum === drumOfRow[row]),
    ),
  };
}
