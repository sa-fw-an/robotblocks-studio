import { useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { cellAfterKey, placeInside } from '@rbs/plugin-api';
import type { CellPlace, GridSize, PluginApi } from '@rbs/plugin-api';
import type { Beats } from './progression';

type GridProps = {
  api: PluginApi;
  beats: Beats;
  beatsPerBar: number;
  soundingBeat: number | undefined;
  placeOnBeat: (beat: number) => void;
};

function beatNumbers(beatsPerBar: number): number[] {
  return Array.from({ length: beatsPerBar }, (_unused, beat) => beat + 1);
}

function cellLabel(api: PluginApi, bar: number, beat: number, chordWords: string): string {
  return api.text
    .find('cell')
    .replace('{bar}', String(bar))
    .replace('{beat}', String(beat))
    .replace('{chord}', chordWords);
}

type BarProps = GridProps & {
  bar: number;
  focused: CellPlace;
  onFocusBeat: (place: CellPlace) => void;
};

// One bar: its number, then a button for each of its beats.
function BarRow(props: BarProps): ReactNode {
  const { api, beats, beatsPerBar, bar, focused } = props;
  return (
    <tr>
      <th scope="row">{bar + 1}</th>
      {beatNumbers(beatsPerBar).map((number) => {
        const beat = bar * beatsPerBar + number - 1;
        const chord = beats[beat];
        const chordWords = api.text.find(chord === undefined ? 'empty' : `chordNames.${chord}`);
        return (
          <td key={number}>
            <button
              type="button"
              aria-label={cellLabel(api, bar + 1, number, chordWords)}
              tabIndex={focused.row === bar && focused.column === number - 1 ? 0 : -1}
              data-chord={chord !== undefined || undefined}
              data-sounding={beat === props.soundingBeat || undefined}
              onFocus={() => {
                props.onFocusBeat({ row: bar, column: number - 1 });
              }}
              onClick={() => {
                props.placeOnBeat(beat);
              }}
            >
              {chord === undefined ? '' : chordWords}
            </button>
          </td>
        );
      })}
    </tr>
  );
}

// Focuses the beat the key leads to; its own onFocus then makes it the one Tab stop.
function moveFocus(event: KeyboardEvent<HTMLTableElement>, from: CellPlace, size: GridSize): void {
  const table = event.currentTarget;
  const isMirrored = getComputedStyle(table).direction === 'rtl';
  const next = cellAfterKey(event.key, from, size, isMirrored);
  if (next === undefined) return;
  event.preventDefault();
  // The table's only buttons are its beats, bar after bar.
  table.querySelectorAll('button')[next.row * size.columns + next.column]?.focus();
}

/** The bars, one row each, with a button for each beat showing its chord. Pressing one places the picked chord. One Tab stop; the arrow keys move inside. */
export function BeatGrid(props: GridProps): ReactNode {
  const { api, beats, beatsPerBar } = props;
  const bars = Array.from({ length: beats.length / beatsPerBar }, (_unused, bar) => bar);
  const [lastFocused, setLastFocused] = useState<CellPlace>({ row: 0, column: 0 });
  const size = { rows: bars.length, columns: beatsPerBar };
  // Fewer bars or beats may have taken the focused beat away.
  const focused = placeInside(lastFocused, size);
  return (
    <div className="chord-builder-scroll">
      <table
        className="chord-builder-grid"
        aria-label={api.text.find('grid')}
        onKeyDown={(event) => {
          moveFocus(event, focused, size);
        }}
      >
        <thead>
          <tr>
            <th scope="col">{api.text.find('bar')}</th>
            {beatNumbers(beatsPerBar).map((number) => (
              <th key={number} scope="col">
                {number}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {bars.map((bar) => (
            <BarRow key={bar} {...props} bar={bar} focused={focused} onFocusBeat={setLastFocused} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
