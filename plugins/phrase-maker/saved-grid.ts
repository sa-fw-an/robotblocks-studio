import {
  addFractions,
  fractionToText,
  isList,
  isPlainObject,
  makeFraction,
  readFraction,
} from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { isLongEnough, moveMarks, rowKey } from './grid';
import type { Grid, GridColumn, GridRow } from './grid';
import { readRow } from './read-setup';
import type { OptionalPlugins } from './read-setup';
import { rowBlock } from './write-blocks';

function valuesOf(grid: Grid): string[] {
  return grid.columns.map((column) => fractionToText(column.value));
}

/** The grid as the tool window keeps it for its tool block until it opens again. `setup` is the grid the tool block set up. Without a tool block to hold the rows, they are kept too. */
export function gridToSave(grid: Grid, setup: Grid, hasToolBlock: boolean): PlainValue {
  return {
    ...(hasToolBlock ? {} : { ownRows: grid.rows.map(rowBlock) }),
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

// Kept data comes from a project file, so each part is checked before it is used.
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

// Where each value ends, counted from the first one's start.
function listEnds(values: readonly string[]): string[] {
  let end = makeFraction(0, 1);
  return values.map((value) => {
    end = addFractions(end, readFraction(value) ?? end);
    return fractionToText(end);
  });
}

// How many values are the same from the start, and the columns that fill their time. The tool may have
// split or joined columns, so this goes back to a place where a column ends too.
function countSame(columns: readonly string[], before: readonly string[], now: readonly string[]) {
  const columnEnds = listEnds(columns);
  const ends = listEnds(now);
  const firstChange = now.findIndex((value, index) => value !== before[index]);
  for (let values = firstChange === -1 ? now.length : firstChange; values > 0; values -= 1) {
    const last = columnEnds.indexOf(ends[values - 1] ?? '');
    if (last !== -1) return { values, columns: last + 1 };
  }
  return { values: 0, columns: 0 };
}

// The kept columns, with the tool block's own where its rhythms changed since: the notes before and after
// the change stay as they were, and a note in it keeps its marks and words by its place.
function fitColumns(kept: GridColumn[], before: readonly string[], setup: Grid): GridColumn[] {
  const now = valuesOf(setup);
  if (now.join() === before.join()) return kept;
  const keptValues = kept.map((column) => fractionToText(column.value));
  const start = countSame(keptValues, before, now);
  const end = countSame(
    keptValues.slice(start.columns).reverse(),
    before.slice(start.values).reverse(),
    now.slice(start.values).reverse(),
  );
  const changed = kept.slice(start.columns, kept.length - end.columns);
  const fitted = setup.columns
    .slice(start.values, setup.columns.length - end.values)
    .map((column, index) => ({ ...column, ...changed[index], value: column.value }));
  return [...kept.slice(0, start.columns), ...fitted, ...kept.slice(kept.length - end.columns)];
}

/** The rows kept by a tool without a tool block, or undefined when none were kept, as in older projects. */
export function readOwnRows(
  kept: PlainValue | undefined,
  plugins: OptionalPlugins,
): GridRow[] | undefined {
  if (!isPlainObject(kept) || !isList(kept.ownRows)) return undefined;
  const rows = kept.ownRows.flatMap((block) => {
    if (!isPlainObject(block) || typeof block.name !== 'string') return [];
    if (!isPlainObject(block.slots)) return [];
    return readRow({ name: block.name, slots: block.slots }, plugins) ?? [];
  });
  return rows.length > 0 ? rows : undefined;
}

/** The kept grid, with its marks moved onto the tool's own rows, or the rows and notes the tool block has now; else the setup. */
export function restoreGrid(kept: PlainValue | undefined, setup: Grid, ownRows?: GridRow[]): Grid {
  if (!isPlainObject(kept) || typeof kept.hasLyrics !== 'boolean') return setup;
  const keptRows = readTexts(kept.rows);
  const setupValues = readTexts(kept.setupValues);
  if (keptRows === undefined || !isList(kept.columns) || kept.columns.length === 0) return setup;
  const columns = kept.columns.map((column) => readColumn(column, keptRows.length));
  const readable = columns.filter((column) => column !== undefined);
  if (readable.length !== kept.columns.length) return setup;
  const fitting = ownRows === undefined ? fitColumns(readable, setupValues ?? [], setup) : readable;
  const rows = ownRows ?? setup.rows;
  return {
    rows,
    columns: moveMarks(fitting, keptRows, rows.map(rowKey)),
    hasLyrics: kept.hasLyrics,
  };
}
