import { useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import { makeMeterBlocks, readSetupMeter } from './meter-blocks';
import { LONGEST_BEAT_NOTE, MOST_BEATS, makeMeter, toggleStrongBeat } from './meter-model';
import type { ToolMeter } from './meter-model';
import { useMeterPlayer } from './use-meter-player';

const TOOL_STYLE: CSSProperties = { display: 'grid', gap: 16, padding: 12 };
const ROW_STYLE: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 8,
  alignItems: 'center',
};
const NUMBER_STYLE: CSSProperties = { width: '5em' };
// The beat sounding now gets a thick outline, so strong (filled) beats still show while playing.
const PLAYING_STYLE: CSSProperties = { outline: '3px solid var(--ui-warning)', outlineOffset: 2 };

type NumberBoxProps = {
  label: string;
  value: number;
  most: number;
  change: (value: number) => void;
};

function NumberBox({ label, value, most, change }: NumberBoxProps): ReactNode {
  return (
    <label style={ROW_STYLE}>
      {label}
      <input
        type="number"
        min={1}
        max={most}
        value={value}
        style={NUMBER_STYLE}
        onChange={(event) => {
          const typed = Number(event.target.value);
          if (typed >= 1) change(typed);
        }}
      />
    </label>
  );
}

type MeterProps = { api: PluginApi; meter: ToolMeter; change: (meter: ToolMeter) => void };

// A new number of beats or beat value starts again from that meter's default strong beats.
function MeterBoxes({ api, meter, change }: MeterProps): ReactNode {
  return (
    <div style={ROW_STYLE}>
      <NumberBox
        label={api.text.find('beats')}
        value={meter.beats}
        most={MOST_BEATS}
        change={(beats) => {
          change(makeMeter(beats, meter.beatNote));
        }}
      />
      <NumberBox
        label={api.text.find('beatNote')}
        value={meter.beatNote}
        most={LONGEST_BEAT_NOTE}
        change={(beatNote) => {
          change(makeMeter(meter.beats, beatNote));
        }}
      />
    </div>
  );
}

function BeatButtons({ api, meter, change, playingBeat }: MeterProps & { playingBeat?: number }) {
  const beats = Array.from({ length: meter.beats }, (_unused, index) => index + 1);
  return (
    <div role="group" aria-label={api.text.find('strongBeats')} style={ROW_STYLE}>
      {beats.map((beat) => (
        <button
          key={beat}
          type="button"
          aria-pressed={meter.strongBeats.includes(beat)}
          aria-label={api.text.find('beat').replace('{number}', String(beat))}
          style={beat === playingBeat ? PLAYING_STYLE : undefined}
          onClick={() => {
            change(toggleStrongBeat(meter, beat));
          }}
        >
          {beat}
        </button>
      ))}
    </div>
  );
}

/** The Meter tool: how many beats in a bar, the beat value, and which beats are strong, to hear and write as blocks. */
export function MeterView({ api, toolWindow }: ToolProps): ReactNode {
  const [meter, setMeter] = useState(() => readSetupMeter(api, toolWindow.openedFrom));
  const [isPlaying, setIsPlaying] = useState(false);
  const playingBeat = useMeterPlayer(api, meter, isPlaying);
  const change = (changed: ToolMeter) => {
    setMeter(changed);
    toolWindow.setUnsavedWork(true);
  };
  const makeBlocks = () => {
    makeMeterBlocks(api, meter);
    toolWindow.setUnsavedWork(false);
  };
  return (
    <div style={TOOL_STYLE}>
      <MeterBoxes api={api} meter={meter} change={change} />
      <p style={{ margin: 0, color: 'var(--ui-muted)' }}>{api.text.find('hint')}</p>
      <BeatButtons api={api} meter={meter} change={change} playingBeat={playingBeat} />
      <div style={ROW_STYLE}>
        <button
          type="button"
          aria-pressed={isPlaying}
          onClick={() => {
            setIsPlaying(!isPlaying);
          }}
        >
          {api.text.find(isPlaying ? 'stop' : 'play')}
        </button>
        <button type="button" onClick={makeBlocks}>
          {api.text.find('makeBlocks')}
        </button>
      </div>
    </div>
  );
}
