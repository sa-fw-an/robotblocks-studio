import { addFractions, makeFraction, multiplyFractions } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type { DrawingValues } from './drawing-rows';
import type { Pitch } from './pitches';
import type { MusicPitchesService } from '../music/services';

/** One row of the grid: a pitch, a pitch in hertz, a drum by its id, like `snare`, or a turtle drawing, like `forward` 100. */
export type GridRow =
  | { kind: 'pitch'; pitch: Pitch }
  | { kind: 'hertz'; hertz: number }
  | { kind: 'drum'; drum: string }
  | { kind: 'drawing'; command: string; values: DrawingValues };

/** One column: a note value, the rows marked in it, by row number, and the words sung on it, if any. Several marks make a chord. */
export type GridColumn = { value: Fraction; marked: number[]; lyric?: string };

/** The Phrase Maker's grid: pitches and drums down, notes across, and a row of lyrics when `hasLyrics`. */
export type Grid = { rows: GridRow[]; columns: GridColumn[]; hasLyrics: boolean };

// Notes shorter than 1/256 are refused.
const SHORTEST_NOTE_BOTTOM = 256;

function replaceColumns(grid: Grid, start: number, count: number, added: GridColumn[]): Grid {
  const columns = grid.columns.toSpliced(start, count, ...added);
  return { ...grid, columns };
}

/** Marks the cell, or unmarks it. */
export function markCell(
  grid: Grid,
  columnIndex: number,
  rowIndex: number,
  shouldMark: boolean,
): Grid {
  const column = grid.columns[columnIndex];
  if (column === undefined || column.marked.includes(rowIndex) === shouldMark) return grid;
  const marked = shouldMark
    ? [...column.marked, rowIndex].toSorted((first, second) => first - second)
    : column.marked.filter((row) => row !== rowIndex);
  return replaceColumns(grid, columnIndex, 1, [{ ...column, marked }]);
}

/** Marks the cell, or unmarks it when it is marked. */
export function toggleCell(grid: Grid, columnIndex: number, rowIndex: number): Grid {
  const isMarked = grid.columns[columnIndex]?.marked.includes(rowIndex) ?? false;
  return markCell(grid, columnIndex, rowIndex, !isMarked);
}

/** Unmarks every cell and empties the lyrics: the Clear button. Rows and columns stay. */
export function clearMarks(grid: Grid): Grid {
  return { ...grid, columns: grid.columns.map((column) => ({ value: column.value, marked: [] })) };
}

/** Puts these words under a column, in the lyrics row. */
export function setLyric(grid: Grid, columnIndex: number, lyric: string): Grid {
  const column = grid.columns[columnIndex];
  if (column === undefined) return grid;
  return replaceColumns(grid, columnIndex, 1, [{ ...column, lyric }]);
}

/** Tells whether any cell is marked. */
export function hasMarks(grid: Grid): boolean {
  return grid.columns.some((column) => column.marked.length > 0);
}

/** Tells whether a note of this value is 1/256 or longer, so the grid can hold it. */
export function isLongEnough(value: Fraction): boolean {
  return value.bottom <= SHORTEST_NOTE_BOTTOM * value.top;
}

/** Tells whether a column can be split into this many parts without a note shorter than 1/256. */
export function canSplit(grid: Grid, columnIndex: number, parts: number): boolean {
  const column = grid.columns[columnIndex];
  if (column === undefined) return false;
  return isLongEnough(multiplyFractions(column.value, makeFraction(1, parts)));
}

/** Splits a column into equal parts, each with the same marks; the first part keeps the words. Three parts make a triplet. */
export function splitColumn(grid: Grid, columnIndex: number, parts: number): Grid {
  const column = grid.columns[columnIndex];
  if (column === undefined || !canSplit(grid, columnIndex, parts)) return grid;
  const value = multiplyFractions(column.value, makeFraction(1, parts));
  const rest = Array.from({ length: parts - 1 }, () => ({ value, marked: column.marked }));
  return replaceColumns(grid, columnIndex, 1, [{ ...column, value }, ...rest]);
}

/** Joins a column with the next one into one longer note, with the first column's marks and words (a tie). */
export function joinWithNext(grid: Grid, columnIndex: number): Grid {
  const column = grid.columns[columnIndex];
  const next = grid.columns[columnIndex + 1];
  if (column === undefined || next === undefined) return grid;
  const joined = { ...column, value: addFractions(column.value, next.value) };
  return replaceColumns(grid, columnIndex, 2, [joined]);
}

/** Adds an empty column of the same value after this one. */
export function addColumnAfter(grid: Grid, columnIndex: number): Grid {
  const column = grid.columns[columnIndex];
  if (column === undefined) return grid;
  return replaceColumns(grid, columnIndex + 1, 0, [{ value: column.value, marked: [] }]);
}

/** Removes a column. The last column stays, so the grid is never empty. */
export function removeColumn(grid: Grid, columnIndex: number): Grid {
  if (grid.columns.length <= 1) return grid;
  return replaceColumns(grid, columnIndex, 1, []);
}

/** Removes a row and its marks. The last row stays, so the grid is never empty. */
export function removeRow(grid: Grid, rowIndex: number): Grid {
  if (grid.rows.length <= 1 || grid.rows[rowIndex] === undefined) return grid;
  const rows = grid.rows.toSpliced(rowIndex, 1);
  const columns = grid.columns.map((column) => ({
    ...column,
    marked: column.marked
      .filter((row) => row !== rowIndex)
      .map((row) => (row > rowIndex ? row - 1 : row)),
  }));
  return { ...grid, rows, columns };
}

// A new row goes under the last row of its kind, or else under the last pitch, or else at the top.
function placeForNewRow(rows: GridRow[], kind: GridRow['kind']): number {
  const lastOfKind = rows.findLastIndex((row) => row.kind === kind);
  if (lastOfKind >= 0) return lastOfKind + 1;
  return rows.findLastIndex((row) => row.kind === 'pitch') + 1;
}

/** Adds a row where it belongs, and tells where that is. The marks stay on their rows. */
export function addRow(grid: Grid, row: GridRow): { grid: Grid; rowIndex: number } {
  const place = placeForNewRow(grid.rows, row.kind);
  const rows = grid.rows.toSpliced(place, 0, row);
  const columns = grid.columns.map((column) => ({
    ...column,
    marked: column.marked.map((marked) => (marked >= place ? marked + 1 : marked)),
  }));
  return { grid: { ...grid, rows, columns }, rowIndex: place };
}

/** Puts another pitch, drum or sound in a row. Its marks stay, so the notes keep their places. */
export function changeRow(grid: Grid, rowIndex: number, row: GridRow): Grid {
  if (grid.rows[rowIndex] === undefined) return grid;
  return { ...grid, rows: grid.rows.with(rowIndex, row) };
}

/** A name for the sound a row makes: two rows with the same key are the same row, so sorting merges them. */
export function rowKey(row: GridRow): string {
  if (row.kind === 'pitch') return `pitch:${row.pitch.name}:${row.pitch.octave}`;
  if (row.kind === 'hertz') return `hertz:${row.hertz}`;
  if (row.kind === 'drum') return `drum:${row.drum}`;
  return `drawing:${row.command}:${JSON.stringify(row.values)}`;
}

// Each new row takes the first old row with the same key that no other new row took yet.
function matchOldRows(oldKeys: readonly string[], newKeys: readonly string[]): Map<number, number> {
  const unused = oldKeys.map((key, index) => ({ key, index }));
  const newIndexOf = new Map<number, number>();
  newKeys.forEach((key, newIndex) => {
    const old = unused.find((candidate) => candidate.key === key);
    if (old === undefined) return;
    newIndexOf.set(old.index, newIndex);
    unused.splice(unused.indexOf(old), 1);
  });
  return newIndexOf;
}

/** Moves the marks from rows with the old keys to the rows with the same keys now. A mark whose row is gone goes too. */
export function moveMarks(
  columns: readonly GridColumn[],
  oldKeys: readonly string[],
  newKeys: readonly string[],
): GridColumn[] {
  const newIndexOf = matchOldRows(oldKeys, newKeys);
  return columns.map((column) => {
    const marked = column.marked.flatMap((row) => {
      const moved = newIndexOf.get(row);
      return moved === undefined ? [] : [moved];
    });
    return { ...column, marked: marked.toSorted((first, second) => first - second) };
  });
}

/** Puts in new rows, as after an undo: marks stay on the rows still there, a row that is gone takes its marks with it, and a new row starts empty. */
export function replaceRows(grid: Grid, rows: GridRow[]): Grid {
  const columns = moveMarks(grid.columns, grid.rows.map(rowKey), rows.map(rowKey));
  return { ...grid, rows, columns };
}

/** How high a row sounds, in hertz, or undefined for a drum, a drawing or a name that isn't a pitch. */
export function hertzOfRow(row: GridRow, pitches: MusicPitchesService): number | undefined {
  if (row.kind === 'hertz') return row.hertz;
  if (row.kind !== 'pitch') return undefined;
  const semitone = pitches.semitonesOf(row.pitch);
  return semitone === undefined ? undefined : pitches.hertzOfSemitones(semitone);
}

/** The number of notes a tuplet of this value has, like 3 for 1/12, or 1 when it isn't in a tuplet. */
export function tupletCount(value: Fraction): number {
  let odd = value.bottom;
  while (odd % 2 === 0) odd /= 2;
  return odd;
}
