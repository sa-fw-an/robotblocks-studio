import { fractionToNumber, fractionToText } from '@rbs/plugin-api';
import type { ReactNode } from 'react';
import { tupletCount } from '../grid';
import type { Grid, GridColumn } from '../grid';
import { rowLabel } from '../export-grid';
import { fillWords } from './fill-words';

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
};

function columnWidth(column: GridColumn): number {
  return Math.max(NARROWEST_COLUMN_PX, fractionToNumber(column.value) * WHOLE_NOTE_WIDTH_PX);
}

function isPicked(selection: Selection, kind: 'row' | 'column', index: number): boolean {
  return selection?.kind === kind && selection.index === index;
}

function GridRows(props: GridTableProps): ReactNode {
  const { grid, words } = props;
  return grid.rows.map((row, rowIndex) => {
    const label = rowLabel(row, words('hertz'));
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
          <td key={columnIndex} data-playing={props.playingColumn === columnIndex || undefined}>
            <button
              type="button"
              className={`phrase-maker-cell is-${row.kind}`}
              style={{ width: columnWidth(column) }}
              aria-pressed={column.marked.includes(rowIndex)}
              aria-label={fillWords(words('cell'), { row: label, number: columnIndex + 1 })}
              onClick={() => {
                props.onToggle(columnIndex, rowIndex);
              }}
            />
          </td>
        ))}
      </tr>
    );
  });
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

/** The grid: a row for each pitch or drum, a column for each note, and the note values below (v3's matrix). */
export function GridTable(props: GridTableProps): ReactNode {
  return (
    <div className="phrase-maker-scroll">
      <table className="phrase-maker-grid" aria-label={props.words('grid')}>
        <tbody>
          <GridRows {...props} />
          <ValueRow {...props} />
        </tbody>
      </table>
    </div>
  );
}
