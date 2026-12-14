import { isList, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import type { Matrix, MatrixPitch } from './matrix-model';

/** Where kept marks belong: a project, and the tool block in it, or '' when the window opened from Settings. */
export type MarksPlace = { project: string; from: string };

// Only the newest are kept, so the setting stays small.
const KEPT_MATRICES = 20;

function isAt(kept: PlainValue, place: MarksPlace): boolean {
  return isPlainObject(kept) && kept.project === place.project && kept.from === place.from;
}

function pitchText(pitch: MatrixPitch): string {
  return `${pitch.name} ${String(pitch.octave)}`;
}

/** The marks the window keeps until it opens again: this matrix's first, in place of the ones kept before for its place. An empty row is kept as ''. */
export function marksToSave(
  saved: PlainValue | undefined,
  place: MarksPlace,
  matrix: Matrix,
): PlainValue {
  const others = isList(saved) ? saved.filter((kept) => !isAt(kept, place)) : [];
  const kept = {
    ...place,
    pitches: matrix.pitches.map(pitchText),
    drums: [...matrix.drums],
    drumOfRow: matrix.drumOfRow.map((drum) => drum ?? ''),
  };
  return [kept, ...others].slice(0, KEPT_MATRICES);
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

/** The matrix with the marks kept for this place, when its rows and drums are the same as then; else the matrix as it is. */
export function restoreMarks(
  saved: PlainValue | undefined,
  place: MarksPlace,
  setup: Matrix,
): Matrix {
  const kept = isList(saved) ? saved.find((matrix) => isAt(matrix, place)) : undefined;
  if (!isPlainObject(kept) || !isSameTexts(kept.drums, setup.drums)) return setup;
  if (!isSameTexts(kept.pitches, setup.pitches.map(pitchText))) return setup;
  const drumOfRow = readMarks(kept.drumOfRow, setup.drums);
  return drumOfRow?.length === setup.pitches.length ? { ...setup, drumOfRow } : setup;
}
