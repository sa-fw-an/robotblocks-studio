import type { CSSProperties, ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';

const ROW_STYLE: CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: 8 };

type ToolbarProps = {
  api: PluginApi;
  isPlaying: boolean;
  hasMarks: boolean;
  togglePlay: () => void;
  save: () => void;
  clear: () => void;
  shift: (rows: number) => void;
};

/** Play, Clear, Move up, Move down and Save as action: v3's toolbar, with Save last, after the changes. */
export function ArpeggioToolbar({
  api,
  isPlaying,
  hasMarks,
  togglePlay,
  save,
  clear,
  shift,
}: ToolbarProps): ReactNode {
  const playWords = api.text.find(isPlaying ? 'stop' : 'play');
  return (
    <div role="toolbar" aria-label={api.text.find('title')} style={ROW_STYLE}>
      <button type="button" aria-pressed={isPlaying} onClick={togglePlay}>
        {playWords}
      </button>
      <button type="button" disabled={!hasMarks} onClick={clear}>
        {api.text.find('clear')}
      </button>
      <button
        type="button"
        onClick={() => {
          shift(1);
        }}
      >
        {api.text.find('moveUp')}
      </button>
      <button
        type="button"
        onClick={() => {
          shift(-1);
        }}
      >
        {api.text.find('moveDown')}
      </button>
      <button type="button" onClick={save}>
        {api.text.find('save')}
      </button>
    </div>
  );
}
