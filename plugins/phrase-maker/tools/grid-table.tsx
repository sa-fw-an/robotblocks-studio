import { useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode, RefObject } from 'react';
import { cellAfterKey, placeInside } from '@rbs/plugin-api';
import type { CellPlace } from '@rbs/plugin-api';
import type { Grid, GridColumn, GridRow } from '../grid';
import { isMarked, paintLine } from '../paint-cells';
import { rowLabel } from '../export-grid';
import { fillWords } from './fill-words';
import { ColumnWidths, columnWidth, isPicked } from './grid-columns';
import type { DrawnGridProps, GridTableProps } from './grid-columns';
import { GridFooter } from './grid-footer';
import { changeLengthByKey } from './length-keys';
import { NoteEnd } from './note-end';
import { usePaint } from './use-paint';
import { useStretch } from './use-stretch';
import { useWholeRows } from './use-whole-rows';

type CellProps = DrawnGridProps & {
  row: GridRow;
  column: GridColumn;
  label: string;
  place: CellPlace;
  focused: CellPlace;
};

// The arrow keys move the focus from cell to cell, so only one cell is a Tab stop (WAI-ARIA grid).
// With Shift they paint: the cells moved over are marked, or not, like the one the focus leaves.
function moveFocus(event: KeyboardEvent<HTMLButtonElement>, props: CellProps): void {
  const size = { rows: props.grid.rows.length, columns: props.grid.columns.length };
  const isRightToLeft = event.currentTarget.closest('[dir]')?.getAttribute('dir') === 'rtl';
  const next = cellAfterKey(event.key, props.place, size, isRightToLeft);
  if (next === undefined) return;
  event.preventDefault();
  if (event.shiftKey) {
    const painted = paintLine(props.grid, props.place, next, isMarked(props.grid, props.place));
    props.onChange(painted);
    props.hear(painted, next);
  }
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
        style={{ width: columnWidth(column, props.stretch) }}
        tabIndex={isFocused ? 0 : -1}
        data-cell={`${place.row}:${place.column}`}
        aria-pressed={isMarked(props.grid, place)}
        aria-label={fillWords(props.words('cell'), { row: props.label, number: place.column + 1 })}
        onFocus={() => {
          props.onFocusCell(place);
        }}
        onKeyDown={(event) => {
          moveFocus(event, props);
          changeLengthByKey(event, props, place.column);
        }}
        onClick={() => {
          props.onToggle(place.column, place.row);
        }}
      />
      {isMarked(props.grid, place) && (
        <NoteEnd {...props} column={place.column} onDone={props.onChange} />
      )}
    </td>
  );
}

function GridRows(props: DrawnGridProps): ReactNode {
  const { grid, words } = props;
  const [lastFocused, setLastFocused] = useState<CellPlace>({ row: 0, column: 0 });
  const focused = placeInside(lastFocused, {
    rows: grid.rows.length,
    columns: grid.columns.length,
  });
  return grid.rows.map((row, rowIndex) => {
    const label = rowLabel(row, words, props.pitchWords);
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

// The footer sits outside the grid's scroll area, so whichever one scrolls sideways, the other follows.
function followSideways(
  from: RefObject<HTMLDivElement | null>,
  to: RefObject<HTMLDivElement | null>,
) {
  if (from.current === null || to.current === null) return;
  to.current.scrollLeft = from.current.scrollLeft;
}

// A drag shows its grid here, and the project keeps only the last one. The columns keep their stretch meanwhile.
function useDrawnGrid(areaRef: RefObject<HTMLDivElement | null>, props: GridTableProps) {
  const { grid, onChange, hear } = props;
  const [draft, showDraft] = useState<Grid | undefined>(undefined);
  const stretch = useStretch(areaRef, grid);
  const paintHandlers = usePaint({ areaRef, grid, showDraft, onDone: onChange, hear });
  return { drawn: { ...props, grid: draft ?? grid, stretch, showDraft }, paintHandlers };
}

/** The grid: a row for each pitch or drum, a column for each note, with the lyrics and note values in a footer below. */
export function GridTable(props: GridTableProps): ReactNode {
  const gridRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLDivElement>(null);
  useWholeRows(gridRef);
  const { drawn, paintHandlers } = useDrawnGrid(gridRef, props);
  return (
    <div className="phrase-maker-frame rbs-tool-box">
      <div
        ref={gridRef}
        className="phrase-maker-scroll"
        {...paintHandlers}
        onScroll={() => {
          followSideways(gridRef, footerRef);
        }}
      >
        <table className="phrase-maker-grid" role="grid" aria-label={props.words('grid')}>
          <ColumnWidths grid={drawn.grid} stretch={drawn.stretch} />
          <tbody>
            <GridRows {...drawn} />
          </tbody>
        </table>
      </div>
      <div
        ref={footerRef}
        className="phrase-maker-footer"
        onScroll={() => {
          followSideways(footerRef, gridRef);
        }}
      >
        <GridFooter {...drawn} />
      </div>
    </div>
  );
}
