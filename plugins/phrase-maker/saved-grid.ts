import { fractionToText, isPlainObject, readFraction } from '@rbs/plugin-api';
import type { BlockId, PlainValue } from '@rbs/plugin-api';
import { isLongEnough, rowKey } from './grid';
import type { Grid, GridColumn } from './grid';

/** The grid as the tool window keeps it until it opens again, with the tool block it came from. */
export function gridToSave(openedFrom: BlockId | undefined, grid: Grid): PlainValue {
  return {
    from: openedFrom ?? '',
    rows: grid.rows.map(rowKey),
    hasLyrics: grid.hasLyrics,
    columns: grid.columns.map((column) => ({
      value: fractionToText(column.value),
      marked: column.marked,
      ...(column.lyric === undefined ? {} : { lyric: column.lyric }),
    })),
  };
}

function isRowNumber(saved: PlainValue, rowCount: number): saved is number {
  return typeof saved === 'number' && Number.isInteger(saved) && saved >= 0 && saved < rowCount;
}

// Kept data comes back from the user's settings, so each part is checked before it is used.
function readColumn(saved: PlainValue, rowCount: number): GridColumn | undefined {
  if (!isPlainObject(saved) || typeof saved.value !== 'string') return undefined;
  const { marked } = saved;
  if (!Array.isArray(marked)) return undefined;
  if (!marked.every((row: PlainValue) => isRowNumber(row, rowCount))) return undefined;
  const uniqueMarks = [...new Set(marked)];
  const value = readFraction(saved.value);
  if (value === undefined || value.top <= 0 || !isLongEnough(value)) return undefined;
  if (typeof saved.lyric === 'string') return { value, marked: uniqueMarks, lyric: saved.lyric };
  return saved.lyric === undefined ? { value, marked: uniqueMarks } : undefined;
}

function hasSameRows(saved: PlainValue | undefined, setup: Grid): boolean {
  if (!Array.isArray(saved) || saved.length !== setup.rows.length) return false;
  return setup.rows.every((row, index) => saved[index] === rowKey(row));
}

/** The kept grid, when it came from this tool block and its rows haven't changed since; else the setup. */
export function restoreGrid(
  saved: PlainValue | undefined,
  openedFrom: BlockId | undefined,
  setup: Grid,
): Grid {
  if (!isPlainObject(saved) || saved.from !== (openedFrom ?? '')) return setup;
  if (!hasSameRows(saved.rows, setup) || typeof saved.hasLyrics !== 'boolean') return setup;
  if (!Array.isArray(saved.columns) || saved.columns.length === 0) return setup;
  const rowCount = setup.rows.length;
  const columns = saved.columns.map((column: PlainValue) => readColumn(column, rowCount));
  const kept = columns.filter((column) => column !== undefined);
  if (kept.length !== saved.columns.length) return setup;
  return { rows: setup.rows, columns: kept, hasLyrics: saved.hasLyrics };
}
