import { fractionToText, isList, isPlainObject, readFraction } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { isLongEnough, moveMarks, rowKey } from './grid';
import type { Grid, GridColumn } from './grid';

function valuesOf(grid: Grid): string[] {
  return grid.columns.map((column) => fractionToText(column.value));
}

/** The grid as the tool window keeps it for its tool block until it opens again. `setup` is the grid the tool block set up. */
export function gridToSave(grid: Grid, setup: Grid): PlainValue {
  return {
    setupValues: valuesOf(setup),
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
  if (!isList(marked) || !marked.every((row) => isRowNumber(row, rowCount))) return undefined;
  const uniqueMarks = [...new Set(marked)];
  const value = readFraction(saved.value);
  if (value === undefined || value.top <= 0 || !isLongEnough(value)) return undefined;
  if (typeof saved.lyric === 'string') return { value, marked: uniqueMarks, lyric: saved.lyric };
  return saved.lyric === undefined ? { value, marked: uniqueMarks } : undefined;
}

function readTexts(saved: PlainValue | undefined): string[] | undefined {
  if (!isList(saved)) return undefined;
  const texts = saved.filter((text) => typeof text === 'string');
  return texts.length === saved.length ? texts : undefined;
}

// The tool block's rhythms set the notes, so a change to them makes a new grid.
function hasSameValues(saved: PlainValue | undefined, setup: Grid): boolean {
  const values = readTexts(saved);
  const setupValues = valuesOf(setup);
  if (values?.length !== setupValues.length) return false;
  return values.every((value, index) => value === setupValues[index]);
}

/** The kept grid, with its marks moved onto the rows the tool block has now; else the setup. A change to the block's note values gives the setup too. */
export function restoreGrid(kept: PlainValue | undefined, setup: Grid): Grid {
  if (!isPlainObject(kept) || typeof kept.hasLyrics !== 'boolean') return setup;
  if (!hasSameValues(kept.setupValues, setup)) return setup;
  const keptRows = readTexts(kept.rows);
  if (keptRows === undefined || !isList(kept.columns) || kept.columns.length === 0) return setup;
  const columns = kept.columns.map((column) => readColumn(column, keptRows.length));
  const readable = columns.filter((column) => column !== undefined);
  if (readable.length !== kept.columns.length) return setup;
  const marked = moveMarks(readable, keptRows, setup.rows.map(rowKey));
  return { rows: setup.rows, columns: marked, hasLyrics: kept.hasLyrics };
}
