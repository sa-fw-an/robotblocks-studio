import { useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { ToolActions, ToolStatusLine } from '@rbs/plugin-api';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import { LiveLink } from './live-link';
import { MetronomeRow } from './metronome-row';
import { readTempoKey } from './tempo-keys';
import { addTap } from './tempo-model';
import { useMetronomes } from './use-metronomes';
import { useTempoTool } from './use-tempo-tool';
import type { TempoTool } from './use-tempo-tool';
import './tempo-tool.css';

// The taps so far, and the metronome they are for: a tap on another one starts a new count.
type TapCount = { index: number; times: number[] };

function useTaps(setTempo: TempoTool['setTempo']) {
  const [count, setCount] = useState<TapCount>({ index: 0, times: [] });
  const tap = (index: number) => {
    const tapped = addTap(count.index === index ? count.times : [], performance.now());
    setCount({ index, times: tapped.times });
    if (tapped.bpm !== undefined) setTempo(index, tapped.bpm);
  };
  const isWaiting = (index: number) => count.index === index && count.times.length === 1;
  return { tap, isWaiting };
}

// The metronome the focus is in, else the first one.
function metronomeOf(target: EventTarget): number {
  const card = target instanceof Element ? target.closest<HTMLElement>('[data-metronome]') : null;
  return Number(card?.dataset.metronome ?? 0);
}

function isTypingBox(target: EventTarget): boolean {
  return target instanceof HTMLInputElement && target.type === 'number';
}

function hearTempoKey(event: KeyboardEvent, tool: TempoTool, tap: (index: number) => void): void {
  if (isTypingBox(event.target)) return;
  const index = metronomeOf(event.target);
  const pressed = readTempoKey(event.nativeEvent, tool.metronomes[index]?.bpm ?? 0);
  if (pressed === undefined) return;
  event.preventDefault();
  if (pressed === 'tap') tap(index);
  else tool.setTempo(index, pressed);
}

function statusOf(tool: TempoTool, isPlaying: boolean): string {
  if (tool.made !== undefined) return tool.made;
  if (tool.isLinked) return 'linked';
  return isPlaying ? 'playing' : 'ready';
}

type ListProps = {
  api: PluginApi;
  tool: TempoTool;
  taps: ReturnType<typeof useTaps>;
  isPlaying: boolean;
};

function MetronomeList({ api, tool, taps, isPlaying }: ListProps): ReactNode {
  const beatsPlayed = useMetronomes(api, tool.metronomes, isPlaying);
  return (
    <div className="tempo-tool-list">
      {tool.metronomes.map(({ bpm }, index) => (
        <MetronomeRow
          key={index}
          {...{ api, bpm, isPlaying, index }}
          beatsPlayed={beatsPlayed[index] ?? 0}
          isTapWaiting={taps.isWaiting(index)}
          tap={() => {
            taps.tap(index);
          }}
          setTempo={(changed) => {
            tool.setTempo(index, changed);
          }}
        />
      ))}
    </div>
  );
}

/** The Tempo tool: a metronome for each tempo block, to hear, change and tap, then write as blocks or link to the program live. */
export function TempoView({ api, toolWindow }: ToolProps): ReactNode {
  const find = (key: string) => api.text.find(key);
  const tool = useTempoTool({ api, toolWindow });
  const [isPlaying, setIsPlaying] = useState(false);
  const taps = useTaps(tool.setTempo);
  const togglePlay = () => {
    setIsPlaying(!isPlaying);
  };
  const play = { name: 'play', label: find(isPlaying ? 'stop' : 'play'), act: togglePlay };
  const makeLabel = find(tool.isUpdate ? 'updateBlocks' : 'makeBlocks');
  return (
    <div
      className="rbs-tool-recipe"
      data-tool-keys
      tabIndex={-1}
      onKeyDown={(event) => {
        hearTempoKey(event, tool, taps.tap);
      }}
    >
      <ToolActions
        main={{ ...play, icon: isPlaying ? 'stop' : 'play' }}
        others={[{ name: 'make', label: makeLabel, icon: 'blocks', act: tool.makeBlocks }]}
      />
      <div className="rbs-tool-recipe-body">
        <MetronomeList {...{ api, tool, taps, isPlaying }} />
        <LiveLink tool={tool} find={find} />
        <p className="tempo-tool-keys">{find('keysHint')}</p>
      </div>
      <ToolStatusLine words={find(`status.${statusOf(tool, isPlaying)}`)} />
    </div>
  );
}
