import type { CSSProperties, ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { Beats } from './progression';

const SCROLL_STYLE: CSSProperties = { overflowX: 'auto', maxWidth: '100%' };
const HEADER_STYLE: CSSProperties = { padding: '0 4px', color: 'var(--ui-muted)' };
const CELL_STYLE: CSSProperties = { width: 56 };
// The beat sounding now is tinted, so the eye can follow Play.
const SOUNDING_CELL_STYLE: CSSProperties = {
  ...CELL_STYLE,
  background: 'var(--rbs-surface-selected)',
};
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

type BarProps = GridProps & { bar: number };

// One bar: its number, then a button for each of its beats.
function BarRow({ api, beats, beatsPerBar, soundingBeat, placeOnBeat, bar }: BarProps): ReactNode {
  return (
    <tr>
      <th scope="row" style={HEADER_STYLE}>
        {bar + 1}
      </th>
      {beatNumbers(beatsPerBar).map((number) => {
        const beat = bar * beatsPerBar + number - 1;
        const chord = beats[beat];
        const chordWords = api.text.find(chord === undefined ? 'empty' : `chordNames.${chord}`);
        return (
          <td key={number}>
            <button
              type="button"
              aria-label={cellLabel(api, bar + 1, number, chordWords)}
              style={beat === soundingBeat ? SOUNDING_CELL_STYLE : CELL_STYLE}
              onClick={() => {
                placeOnBeat(beat);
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

/** The bars, one row each, with a button for each beat showing its chord. Pressing one places the picked chord. */
export function BeatGrid(props: GridProps): ReactNode {
  const { api, beats, beatsPerBar } = props;
  const bars = Array.from({ length: beats.length / beatsPerBar }, (_unused, bar) => bar);
  return (
    <div style={SCROLL_STYLE}>
      <table aria-label={api.text.find('grid')}>
        <thead>
          <tr>
            <th scope="col" style={HEADER_STYLE}>
              {api.text.find('bar')}
            </th>
            {beatNumbers(beatsPerBar).map((number) => (
              <th key={number} scope="col" style={HEADER_STYLE}>
                {number}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {bars.map((bar) => (
            <BarRow key={bar} {...props} bar={bar} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
