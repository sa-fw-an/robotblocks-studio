import { fractionToNumber } from '@rbs/plugin-api';
import type { ReactNode } from 'react';
import type { Grid, GridColumn } from '../grid';
import type { PitchWords } from '../pitches';

// A column is as wide as its note is long, so a 1/2 note looks twice as long as a 1/4 note.
const WHOLE_NOTE_WIDTH_PX = 192;
const NARROWEST_COLUMN_PX = 44;
// Each cell keeps 1 px of space on both sides (phrase-maker.css).
const CELL_SPACE_PX = 2;

/** The row or column picked for the edit bar, if any. */
export type Selection = { kind: 'row' | 'column'; index: number } | undefined;

/** What the grid and its footer are drawn from, and what they do when pressed or typed in. */
export type GridTableProps = {
  grid: Grid;
  selection: Selection;
  playingColumn: number | undefined;
  words: (key: string) => string;
  pitchWords: PitchWords;
  onToggle: (column: number, row: number) => void;
  onSelect: (selection: Selection) => void;
  onLyric: (column: number, lyric: string) => void;
};

/** How wide a note's cell is, in CSS pixels. */
export function columnWidth(column: GridColumn): number {
  return Math.max(NARROWEST_COLUMN_PX, fractionToNumber(column.value) * WHOLE_NOTE_WIDTH_PX);
}

/** Whether this row or column is the one picked for the edit bar. */
export function isPicked(selection: Selection, kind: 'row' | 'column', index: number): boolean {
  return selection?.kind === kind && selection.index === index;
}

/** The same column widths for the grid and its footer, so their columns line up. */
export function ColumnWidths({ grid }: { grid: Grid }): ReactNode {
  return (
    <colgroup>
      <col />
      {grid.columns.map((column, columnIndex) => (
        <col key={columnIndex} style={{ width: columnWidth(column) + CELL_SPACE_PX }} />
      ))}
    </colgroup>
  );
}
