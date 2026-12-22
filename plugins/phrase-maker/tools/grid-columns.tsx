import { fractionToNumber } from '@rbs/plugin-api';
import type { CellPlace } from '@rbs/plugin-api';
import type { ReactNode } from 'react';
import type { Grid, GridColumn } from '../grid';
import type { PitchWords } from '../pitches';

// A column is as wide as its note is long, so a 1/2 note looks twice as long as a 1/4 note.
export const WHOLE_NOTE_WIDTH_PX = 192;
const NARROWEST_COLUMN_PX = 44;
// Each cell keeps 1 px of space on both sides (phrase-maker.css).
export const CELL_SPACE_PX = 2;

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
  // A stroke across cells or a new length, once it is done.
  onChange: (grid: Grid) => void;
  // Plays a marked cell.
  hear: (grid: Grid, place: CellPlace) => void;
  onSelect: (selection: Selection) => void;
  onLyric: (column: number, lyric: string) => void;
};

/** What the grid and its footer are drawn with: the table's props and how much the note columns are widened to fill the area. */
export type DrawnGridProps = GridTableProps & {
  stretch: number;
  // Shows a grid while a drag goes on, without keeping it.
  showDraft: (grid: Grid | undefined) => void;
};

/** How wide a note's cell is, in CSS pixels, widened by `stretch` so the grid fills its area. */
export function columnWidth(column: GridColumn, stretch = 1): number {
  return (
    Math.max(NARROWEST_COLUMN_PX, fractionToNumber(column.value) * WHOLE_NOTE_WIDTH_PX) * stretch
  );
}

/** Whether this row or column is the one picked for the edit bar. */
export function isPicked(selection: Selection, kind: 'row' | 'column', index: number): boolean {
  return selection?.kind === kind && selection.index === index;
}

/** The same column widths for the grid and its footer, so their columns line up. */
export function ColumnWidths({ grid, stretch }: { grid: Grid; stretch: number }): ReactNode {
  return (
    <colgroup>
      <col />
      {grid.columns.map((column, columnIndex) => (
        <col key={columnIndex} style={{ width: columnWidth(column, stretch) + CELL_SPACE_PX }} />
      ))}
    </colgroup>
  );
}
