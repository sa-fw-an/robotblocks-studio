import { fractionToText } from '@rbs/plugin-api';
import type { Grid, GridRow } from './grid';
import type { PitchWords } from './pitches';

const MARK = '●';
const TABLE_STYLE = 'border-collapse:collapse;font-family:sans-serif';
const CELL_STYLE = 'border:1px solid;padding:4px 8px;text-align:center';

// A drum id or a typed pitch name comes from the project, so it is escaped, never run (01 §7).
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** The words a row shows, like `sol 4`, `440 Hz`, `snare` or `forward 100`. `words` finds the tool's words, like `hertz` for `{hz} Hz`. */
export function rowLabel(
  row: GridRow,
  words: (key: string) => string,
  pitchWords: PitchWords,
): string {
  if (row.kind === 'pitch') return pitchWords(row.pitch);
  if (row.kind === 'hertz') return words('hertz').replace('{hz}', String(row.hertz));
  if (row.kind === 'drum') return row.drum;
  return [words(`drawings.${row.command}`), ...Object.values(row.values)].join(' ');
}

function cell(text: string): string {
  return `<td style="${CELL_STYLE}">${escapeHtml(text)}</td>`;
}

/** The grid as a small web page with one table. */
export function gridAsHtml(
  grid: Grid,
  title: string,
  words: (key: string) => string,
  pitchWords: PitchWords,
): string {
  const rows = grid.rows.map((row, rowIndex) => {
    const marks = grid.columns.map((column) => cell(column.marked.includes(rowIndex) ? MARK : ''));
    return `<tr>${cell(rowLabel(row, words, pitchWords))}${marks.join('')}</tr>`;
  });
  const values = grid.columns.map((column) => cell(fractionToText(column.value)));
  const table = `<table style="${TABLE_STYLE}">${rows.join('')}<tr>${cell('')}${values.join('')}</tr></table>`;
  const safeTitle = escapeHtml(title);
  return `<!doctype html>\n<html><head><meta charset="utf-8"><title>${safeTitle}</title></head><body>${table}</body></html>\n`;
}
