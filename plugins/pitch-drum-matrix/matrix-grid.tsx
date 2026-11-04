import { useSyncExternalStore } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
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

/** The pitch-drum grid: a row for each pitch, a column for each drum, and a pressed cell where a pitch plays a drum. */
export function MatrixGrid({ api, matrix, playingRow, mark }: GridProps): ReactNode {
  // The rows are named again as soon as the project's key changes.
  const musicKey = api.services.get<MusicKeyService>('music.key');
  useSyncExternalStore(musicKey.listenToKeyChanges, musicKey.spellingNow);
  return (
    <table>
      <thead>
        <tr>
          <th scope="col">{api.text.find('pitch')}</th>
          {matrix.drums.map((drum) => (
            <th key={drum} scope="col">
              {drumWords(api, drum)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {matrix.pitches.map((pitch, row) => (
          <tr key={row} style={row === playingRow ? PLAYING_ROW : undefined}>
            <th scope="row">{pitchWords(api, pitch)}</th>
            {matrix.drums.map((drum) => (
              <td key={drum}>
                <button
                  type="button"
                  aria-pressed={matrix.drumOfRow[row] === drum}
                  aria-label={`${pitchWords(api, pitch)}, ${drumWords(api, drum)}`}
                  style={CELL_STYLE}
                  onClick={() => {
                    mark(row, drum);
                  }}
                />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
