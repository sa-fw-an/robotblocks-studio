import { fractionToNumber, fractionToText } from '@rbs/plugin-api';
import { useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { tupletCount } from '../grid';
import type { Grid, GridColumn, GridRow } from '../grid';
import { rowLabel } from '../export-grid';
import { fillWords } from './fill-words';
import { cellAfterKey, placeInside } from './grid-keys';
import type { CellPlace } from './grid-keys';

// Like v3, a column is as wide as its note is long, so a 1/2 note looks twice as long as a 1/4 note.
const WHOLE_NOTE_WIDTH_PX = 192;
const NARROWEST_COLUMN_PX = 44;

/** The row or column picked for the edit bar, if any. */
export type Selection = { kind: 'row' | 'column'; index: number } | undefined;

type GridTableProps = {
  grid: Grid;
  selection: Selection;
  playingColumn: number | undefined;
  words: (key: string) => string;
  onToggle: (column: number, row: number) => void;
  onSelect: (selection: Selection) => void;
  onLyric: (column: number, lyric: string) => void;
};

function columnWidth(column: GridColumn): number {
  return Math.max(NARROWEST_COLUMN_PX, fractionToNumber(column.value) * WHOLE_NOTE_WIDTH_PX);
}

function isPicked(selection: Selection, kind: 'row' | 'column', index: number): boolean {
  return selection?.kind === kind && selection.index === index;
}

type CellProps = GridTableProps & {
  row: GridRow;
  column: GridColumn;
  label: string;
  place: CellPlace;
  focused: CellPlace;
};

// The arrow keys move the focus from cell to cell, so only one cell is a Tab stop (WAI-ARIA grid).
function moveFocus(event: KeyboardEvent<HTMLButtonElement>, props: CellProps): void {
  const size = { rows: props.grid.rows.length, columns: props.grid.columns.length };
  const isRightToLeft = event.currentTarget.closest('[dir]')?.getAttribute('dir') === 'rtl';
  const next = cellAfterKey(event.key, props.place, size, isRightToLeft);
  if (next === undefined) return;
  event.preventDefault();
  const table = event.currentTarget.closest('table');
  table?.querySelector<HTMLElement>(`[data-cell="${next.row}:${next.column}"]`)?.focus();
}

function GridCell(props: CellProps & { onFocusCell: (place: CellPlace) => void }): ReactNode {
  const { place, focused, column } = props;
  const isFocused = focused.row === place.row && focused.column === place.column;
  return (
    <td data-playing={props.playingColumn === place.column || undefined}>
      <button
        type="button"
        className={`phrase-maker-cell is-${props.row.kind}`}
        style={{ width: columnWidth(column) }}
        tabIndex={isFocused ? 0 : -1}
        data-cell={`${place.row}:${place.column}`}
        aria-pressed={column.marked.includes(place.row)}
        aria-label={fillWords(props.words('cell'), { row: props.label, number: place.column + 1 })}
        onFocus={() => {
          props.onFocusCell(place);
        }}
        onKeyDown={(event) => {
          moveFocus(event, props);
        }}
        onClick={() => {
          props.onToggle(place.column, place.row);
        }}
      />
    </td>
  );
}

function GridRows(props: GridTableProps): ReactNode {
  const { grid, words } = props;
  const [lastFocused, setLastFocused] = useState<CellPlace>({ row: 0, column: 0 });
  const focused = placeInside(lastFocused, {
    rows: grid.rows.length,
    columns: grid.columns.length,
  });
  return grid.rows.map((row, rowIndex) => {
    const label = rowLabel(row, words);
    return (
      <tr key={rowIndex}>
        <th scope="row">
          <button
            type="button"
            className={`phrase-maker-row is-${row.kind}`}
            aria-pressed={isPicked(props.selection, 'row', rowIndex)}
            onClick={() => {
              props.onSelect({ kind: 'row', index: rowIndex });
            }}
          >
            {label}
          </button>
        </th>
        {grid.columns.map((column, columnIndex) => (
          <GridCell
            key={columnIndex}
            {...props}
            row={row}
            column={column}
            label={label}
            place={{ row: rowIndex, column: columnIndex }}
            focused={focused}
            onFocusCell={setLastFocused}
          />
        ))}
      </tr>
    );
  });
}

// v3's lyrics row: a box under each note for the words sung on it.
function LyricsRow(props: GridTableProps): ReactNode {
  const { words } = props;
  return (
    <tr className="phrase-maker-lyrics">
      <th scope="row">{words('lyrics')}</th>
      {props.grid.columns.map((column, columnIndex) => (
        <td key={columnIndex}>
          <input
            type="text"
            style={{ width: columnWidth(column) }}
            value={column.lyric ?? ''}
            aria-label={fillWords(words('lyricOf'), { number: columnIndex + 1 })}
            onChange={(event) => {
              props.onLyric(columnIndex, event.currentTarget.value);
            }}
          />
        </td>
      ))}
    </tr>
  );
}

function ValueRow(props: GridTableProps): ReactNode {
  return (
    <tr className="phrase-maker-values">
      <td />
      {props.grid.columns.map((column, columnIndex) => {
        const value = fractionToText(column.value);
        const tuplet = tupletCount(column.value);
        return (
          <td key={columnIndex}>
            <button
              type="button"
              className="phrase-maker-value"
              aria-pressed={isPicked(props.selection, 'column', columnIndex)}
              aria-label={fillWords(props.words('column'), { number: columnIndex + 1, value })}
              onClick={() => {
                props.onSelect({ kind: 'column', index: columnIndex });
              }}
            >
              {tuplet > 1 && <span className="phrase-maker-tuplet">{tuplet}</span>}
              {value}
            </button>
          </td>
        );
      })}
    </tr>
  );
}

/** The grid: a row for each pitch or drum, a column for each note, the lyrics if they are on, and the note values below (v3's matrix). */
export function GridTable(props: GridTableProps): ReactNode {
  return (
    <div className="phrase-maker-scroll rbs-tool-box">
      <table className="phrase-maker-grid" role="grid" aria-label={props.words('grid')}>
        <tbody>
          <GridRows {...props} />
          {props.grid.hasLyrics && <LyricsRow {...props} />}
          <ValueRow {...props} />
        </tbody>
      </table>
    </div>
  );
}
