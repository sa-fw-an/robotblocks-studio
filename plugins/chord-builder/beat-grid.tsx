import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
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

type BarProps = GridProps & { bar: number };

// One bar: its number, then a button for each of its beats.
function BarRow({ api, beats, beatsPerBar, soundingBeat, placeOnBeat, bar }: BarProps): ReactNode {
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
              data-chord={chord !== undefined || undefined}
              data-sounding={beat === soundingBeat || undefined}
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
    <div className="chord-builder-scroll">
      <table className="chord-builder-grid" aria-label={api.text.find('grid')}>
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
            <BarRow key={bar} {...props} bar={bar} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
