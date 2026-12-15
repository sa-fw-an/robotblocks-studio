import { useState } from 'react';
import type { ReactNode } from 'react';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import { MetronomeRow } from './metronome-row';
import { makeTempoBlocks, readSetupMetronomes } from './tempo-blocks';
import { useMetronomes } from './use-metronomes';

type ToolbarProps = {
  api: PluginApi;
  isPlaying: boolean;
  togglePlay: () => void;
  make: () => void;
};

function TempoToolbar({ api, isPlaying, togglePlay, make }: ToolbarProps): ReactNode {
  return (
    <div role="toolbar" aria-label={api.text.find('title')} className="rbs-tool-row">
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
  const [metronomes, setMetronomes] = useState(() =>
    readSetupMetronomes(api, toolWindow.openedFrom),
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const elapsed = useMetronomes(api, metronomes, isPlaying);
  const setTempo = (index: number, bpm: number) => {
    if (metronomes[index]?.bpm === bpm) return;
    setMetronomes(metronomes.map((old, place) => (place === index ? { ...old, bpm } : old)));
    toolWindow.setUnsavedWork(true);
  };
  return (
    <div className="rbs-tool-stack">
      <TempoToolbar
        api={api}
        isPlaying={isPlaying}
        togglePlay={() => {
          setIsPlaying(!isPlaying);
        }}
        make={() => {
          makeTempoBlocks(api, metronomes, toolWindow.openedFrom);
          toolWindow.setUnsavedWork(false);
        }}
      />
      {metronomes.map(({ bpm }, index) => (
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
