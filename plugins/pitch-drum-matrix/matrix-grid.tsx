import type { CSSProperties, ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { Matrix } from './matrix-model';
import { pitchWords } from './matrix-sounds';

// The row playing now is tinted, like v3 lights the row's label.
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

/** v3's pitch-drum grid: a row for each pitch, a column for each drum, and a pressed cell where a pitch plays a drum. */
export function MatrixGrid({ api, matrix, playingRow, mark }: GridProps): ReactNode {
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
            <th scope="row">{pitchWords(pitch)}</th>
            {matrix.drums.map((drum) => (
              <td key={drum}>
                <button
                  type="button"
                  aria-pressed={matrix.drumOfRow[row] === drum}
                  aria-label={`${pitchWords(pitch)}, ${drumWords(api, drum)}`}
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
