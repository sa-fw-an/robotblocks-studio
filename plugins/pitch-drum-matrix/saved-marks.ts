import { isList, isPlainObject } from '@rbs/plugin-api';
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

function isSameTexts(saved: PlainValue | undefined, texts: readonly string[]): boolean {
  if (!isList(saved) || saved.length !== texts.length) return false;
  return saved.every((text, index) => text === texts[index]);
}

// Kept data comes back from the user's settings, so each part is checked before it is used.
function readMarks(kept: PlainValue | undefined, drums: readonly string[]) {
  if (!isList(kept)) return undefined;
  const marks: (string | undefined)[] = [];
  for (const drum of kept) {
    if (drum === '') marks.push(undefined);
    else if (typeof drum === 'string' && drums.includes(drum)) marks.push(drum);
    else return undefined;
  }
  return marks;
}

/** The matrix with the kept marks, when its rows and drums are the same as then; else the matrix as it is. */
export function restoreMarks(kept: PlainValue | undefined, setup: Matrix): Matrix {
  if (!isPlainObject(kept) || !isSameTexts(kept.drums, setup.drums)) return setup;
  if (!isSameTexts(kept.pitches, setup.pitches.map(pitchText))) return setup;
  const drumOfRow = readMarks(kept.drumOfRow, setup.drums);
  return drumOfRow?.length === setup.pitches.length ? { ...setup, drumOfRow } : setup;
}
