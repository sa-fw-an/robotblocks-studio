import { useState, useSyncExternalStore } from 'react';
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
import { cellAfterKey, placeInside } from '@rbs/plugin-api';
import type { CellPlace, GridSize, PluginApi } from '@rbs/plugin-api';
import type { MusicKeyService } from '../music/services';
import type { Matrix } from './matrix-model';
import { pitchWords } from './matrix-sounds';

// The row playing now is tinted.
const PLAYING_ROW: CSSProperties = {
  background: 'color-mix(in srgb, var(--ui-warning) 18%, transparent)',
};
const CELL_STYLE: CSSProperties = { minWidth: 'var(--rbs-touch)', width: '100%' };

type GridProps = {
  api: PluginApi;
  matrix: Matrix;
  playingRow: number | undefined;
  mark: (row: number, drum: string) => void;
};

// The drum's words from this plugin's text, or its id when the plugin has none for it.
function drumWords(api: PluginApi, drum: string): string {
  const key = `drums.${drum}`;
  const words = api.text.find(key);
  return words.endsWith(key) ? drum : words;
}

// The arrow keys move the focus from cell to cell, so only one cell is a Tab stop.
function moveFocus(event: KeyboardEvent<HTMLButtonElement>, from: CellPlace, size: GridSize): void {
  const isRightToLeft = getComputedStyle(event.currentTarget).direction === 'rtl';
  const next = cellAfterKey(event.key, from, size, isRightToLeft);
  if (next === undefined) return;
  event.preventDefault();
  const cellName = `${String(next.row)}:${String(next.column)}`;
  event.currentTarget
    .closest('table')
    ?.querySelector<HTMLElement>(`[data-cell="${cellName}"]`)
    ?.focus();
}

function MatrixHeader({ api, drums }: { api: PluginApi; drums: readonly string[] }): ReactNode {
  return (
    <thead>
      <tr>
        <th scope="col">{api.text.find('pitch')}</th>
        {drums.map((drum) => (
          <th key={drum} scope="col">
            {drumWords(api, drum)}
          </th>
        ))}
      </tr>
    </thead>
  );
}

type CellProps = {
  label: string;
  place: CellPlace;
  size: GridSize;
  isPressed: boolean;
  isFocused: boolean;
  focus: () => void;
  press: () => void;
};

function MatrixCell({
  label,
  place,
  size,
  isPressed,
  isFocused,
  focus,
  press,
}: CellProps): ReactNode {
  return (
    <td>
      <button
        type="button"
        data-cell={`${String(place.row)}:${String(place.column)}`}
        tabIndex={isFocused ? 0 : -1}
        aria-pressed={isPressed}
        aria-label={label}
        style={CELL_STYLE}
        onFocus={focus}
        onKeyDown={(event) => {
          moveFocus(event, place, size);
        }}
        onClick={press}
      />
    </td>
  );
}

/** The pitch-drum grid: a row for each pitch, a column for each drum, and a pressed cell where a pitch plays a drum. */
export function MatrixGrid({ api, matrix, playingRow, mark }: GridProps): ReactNode {
  // The rows are named again as soon as the project's key changes.
  const musicKey = api.services.get<MusicKeyService>('music.key');
  useSyncExternalStore(musicKey.listenToKeyChanges, musicKey.spellingNow);
  const [lastFocused, setLastFocused] = useState<CellPlace>({ row: 0, column: 0 });
  const size = { rows: matrix.pitches.length, columns: matrix.drums.length };
  const focused = placeInside(lastFocused, size);
  return (
    <table>
      <MatrixHeader api={api} drums={matrix.drums} />
      <tbody>
        {matrix.pitches.map((pitch, row) => (
          <tr key={row} style={row === playingRow ? PLAYING_ROW : undefined}>
            <th scope="row">{pitchWords(api, pitch)}</th>
            {matrix.drums.map((drum, column) => (
              <MatrixCell
                key={drum}
                label={`${pitchWords(api, pitch)}, ${drumWords(api, drum)}`}
                place={{ row, column }}
                size={size}
                isPressed={matrix.drumOfRow[row] === drum}
                isFocused={focused.row === row && focused.column === column}
                focus={() => {
                  setLastFocused({ row, column });
                }}
                press={() => {
                  mark(row, drum);
                }}
              />
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
