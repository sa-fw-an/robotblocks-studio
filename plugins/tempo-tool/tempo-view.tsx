import { useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import { MetronomeRow } from './metronome-row';
import { makeTempoBlocks, readSetupTempos } from './tempo-blocks';
import { useMetronomes } from './use-metronomes';

const TOOL_STYLE: CSSProperties = { display: 'grid', gap: 16, padding: 12 };
const ROW_STYLE: CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: 8 };

type ToolbarProps = {
  api: PluginApi;
  isPlaying: boolean;
  togglePlay: () => void;
  make: () => void;
};

function TempoToolbar({ api, isPlaying, togglePlay, make }: ToolbarProps): ReactNode {
  return (
    <div role="toolbar" aria-label={api.text.find('title')} style={ROW_STYLE}>
      <button type="button" aria-pressed={isPlaying} onClick={togglePlay}>
        {api.text.find(isPlaying ? 'stop' : 'play')}
      </button>
      <button type="button" onClick={make}>
        {api.text.find('makeBlocks')}
      </button>
    </div>
  );
}

/** The Tempo tool: a metronome for each tempo block in the tool block, to hear, change and tap, then write as blocks. */
export function TempoView({ api, toolWindow }: ToolProps): ReactNode {
  const [tempos, setTempos] = useState(() => readSetupTempos(api, toolWindow.openedFrom));
  const [isPlaying, setIsPlaying] = useState(false);
  const elapsed = useMetronomes(api, tempos, isPlaying);
  const setTempo = (index: number, bpm: number) => {
    if (tempos[index] === bpm) return;
    setTempos(tempos.map((old, place) => (place === index ? bpm : old)));
    toolWindow.setUnsavedWork(true);
  };
  return (
    <div style={TOOL_STYLE}>
      <TempoToolbar
        api={api}
        isPlaying={isPlaying}
        togglePlay={() => {
          setIsPlaying(!isPlaying);
        }}
        make={() => {
          makeTempoBlocks(api, tempos);
          toolWindow.setUnsavedWork(false);
        }}
      />
      {tempos.map((bpm, index) => (
        <MetronomeRow
          key={index}
          api={api}
          number={index + 1}
          bpm={bpm}
          elapsed={elapsed}
          isPlaying={isPlaying}
          setTempo={(changed) => {
            setTempo(index, changed);
          }}
        />
      ))}
    </div>
  );
}
