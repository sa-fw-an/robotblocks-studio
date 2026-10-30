import { hertzOfRow, rowKey } from './grid';
import type { Grid, GridRow } from './grid';
import type { MusicPitchesService } from '../music/services';

type NumberedRow = { row: GridRow; index: number };

/** Sorts the rows from the highest pitch down, drums and drawings last, and merges rows that name the same sound. Marks follow their rows. */
export function sortRows(grid: Grid, pitches: MusicPitchesService): Grid {
  // Highest first; drums and drawings keep their order at the bottom, as in v3.
  const compareRows = (first: NumberedRow, second: NumberedRow) =>
    (hertzOfRow(second.row, pitches) ?? -1) - (hertzOfRow(first.row, pitches) ?? -1);
  const sorted = grid.rows.map((row, index) => ({ row, index })).toSorted(compareRows);
  const rows: GridRow[] = [];
  const newIndexOf = new Map<number, number>();
  const placeOfKey = new Map<string, number>();
  for (const { row, index } of sorted) {
    const key = rowKey(row);
    const place = placeOfKey.get(key) ?? rows.length;
    if (place === rows.length) {
      placeOfKey.set(key, place);
      rows.push(row);
    }
    newIndexOf.set(index, place);
  }
  const columns = grid.columns.map((column) => {
    const moved = new Set(column.marked.map((row) => newIndexOf.get(row) ?? row));
    return { ...column, marked: [...moved].toSorted((first, second) => first - second) };
  });
  return { ...grid, rows, columns };
}
