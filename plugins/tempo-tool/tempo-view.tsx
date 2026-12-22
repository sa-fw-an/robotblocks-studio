import { useState } from 'react';
import type { ReactNode } from 'react';
import { ToolActions, ToolStatusLine } from '@rbs/plugin-api';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import { MetronomeRow } from './metronome-row';
import { metronomesToSave, restoreMetronomes } from './saved-metronomes';
import { makeTempoBlocks, readSetupMetronomes } from './tempo-blocks';
import type { Metronome } from './tempo-blocks';
import { useMetronomes } from './use-metronomes';
import './tempo-tool.css';

// What the status line tells: how to start, that it plays, or that the blocks are made.
type Status = 'ready' | 'playing' | 'made';

type ListProps = {
  api: PluginApi;
  metronomes: readonly Metronome[];
  elapsed: number;
  isPlaying: boolean;
  setTempo: (index: number, bpm: number) => void;
};

function MetronomeList({ api, metronomes, elapsed, isPlaying, setTempo }: ListProps): ReactNode {
  return (
    <div className="tempo-tool-list">
      {metronomes.map(({ bpm }, index) => (
        <MetronomeRow
          key={index}
          {...{ api, bpm, elapsed, isPlaying }}
          number={index + 1}
          setTempo={(changed) => {
            setTempo(index, changed);
          }}
        />
      ))}
    </div>
  );
}

/** The Tempo tool: a metronome for each tempo block in the tool block, to hear, change and tap, then write as blocks. */
export function TempoView({ api, toolWindow }: ToolProps): ReactNode {
  const find = (key: string) => api.text.find(key);
  const [setup] = useState(() => readSetupMetronomes(api, toolWindow.openedFrom));
  const [metronomes, setMetronomes] = useState(() =>
    restoreMetronomes(toolWindow.savedWork, setup),
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [status, setStatus] = useState<Status>('ready');
  const elapsed = useMetronomes(api, metronomes, isPlaying);
  const setTempo = (index: number, bpm: number) => {
    if (metronomes[index]?.bpm === bpm) return;
    const changed = metronomes.map((old, place) => (place === index ? { ...old, bpm } : old));
    setMetronomes(changed);
    toolWindow.saveWork(metronomesToSave(changed, setup));
  };
  const togglePlay = () => {
    setIsPlaying(!isPlaying);
    setStatus(isPlaying ? 'ready' : 'playing');
  };
  const play = { name: 'play', label: find(isPlaying ? 'stop' : 'play'), act: togglePlay };
  const make = () => {
    makeTempoBlocks(api, metronomes, toolWindow.openedFrom);
    setStatus('made');
  };
  return (
    <div className="rbs-tool-recipe">
      <ToolActions
        main={{ ...play, icon: isPlaying ? 'stop' : 'play' }}
        others={[{ name: 'make', label: find('makeBlocks'), icon: 'blocks', act: make }]}
      />
      <div className="rbs-tool-recipe-body">
        <MetronomeList {...{ api, metronomes, elapsed, isPlaying }} setTempo={setTempo} />
      </div>
      <ToolStatusLine words={find(`status.${status}`)} />
    </div>
  );
}
