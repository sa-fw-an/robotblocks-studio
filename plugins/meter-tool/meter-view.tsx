import { useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import { makeMeterBlocks, readSetupMeter } from './meter-blocks';
import { MOST_BEATS, makeMeter, toggleStrongBeat } from './meter-model';
import type { ToolMeter } from './meter-model';
import { useMeterPlayer } from './use-meter-player';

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
    <label className="rbs-tool-row">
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

type PartBoxProps = { label: string; value: number; change: (value: number) => void };

// One part of the beat value, its top or bottom number: any whole number from 1, as `set-meter` allows.
function PartBox({ label, value, change }: PartBoxProps): ReactNode {
  return (
    <input
      type="number"
      min={1}
      aria-label={label}
      value={value}
      style={NUMBER_STYLE}
      onChange={(event) => {
        const typed = Number(event.target.value);
        if (Number.isInteger(typed) && typed >= 1) change(typed);
      }}
    />
  );
}

type MeterProps = { api: PluginApi; meter: ToolMeter; change: (meter: ToolMeter) => void };

// The beat value as a fraction, like 3/8 for a dotted quarter-note beat.
function BeatValueBoxes({ api, meter, change }: MeterProps): ReactNode {
  const { beatValue } = meter;
  return (
    <div role="group" aria-label={api.text.find('beatValue')} className="rbs-tool-row">
      <span>{api.text.find('beatValue')}</span>
      <PartBox
        label={api.text.find('beatValueTop')}
        value={beatValue.top}
        change={(top) => {
          change(makeMeter(meter.beats, { ...beatValue, top }));
        }}
      />
      <span aria-hidden="true">{api.text.find('over')}</span>
      <PartBox
        label={api.text.find('beatValueBottom')}
        value={beatValue.bottom}
        change={(bottom) => {
          change(makeMeter(meter.beats, { ...beatValue, bottom }));
        }}
      />
    </div>
  );
}

// A new number of beats or beat value starts again from that meter's default strong beats.
function MeterBoxes({ api, meter, change }: MeterProps): ReactNode {
  return (
    <div className="rbs-tool-row">
      <NumberBox
        label={api.text.find('beats')}
        value={meter.beats}
        most={MOST_BEATS}
        change={(beats) => {
          change(makeMeter(beats, meter.beatValue));
        }}
      />
      <BeatValueBoxes api={api} meter={meter} change={change} />
    </div>
  );
}

function BeatButtons({ api, meter, change, playingBeat }: MeterProps & { playingBeat?: number }) {
  const beats = Array.from({ length: meter.beats }, (_unused, index) => index + 1);
  return (
    <div role="group" aria-label={api.text.find('strongBeats')} className="rbs-tool-row">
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
    makeMeterBlocks(api, meter, toolWindow.openedFrom);
    toolWindow.setUnsavedWork(false);
  };
  return (
    <div className="rbs-tool-stack">
      <MeterBoxes api={api} meter={meter} change={change} />
      <p style={{ margin: 0, color: 'var(--ui-muted)' }}>{api.text.find('hint')}</p>
      <BeatButtons api={api} meter={meter} change={change} playingBeat={playingBeat} />
      <div className="rbs-tool-row">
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
