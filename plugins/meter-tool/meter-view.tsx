import { useState } from 'react';
import type { ReactNode } from 'react';
import {
  ToolActions,
  ToolChoices,
  ToolStatusLine,
  fractionToText,
  makeFraction,
} from '@rbs/plugin-api';
import type { Fraction, PluginApi, ToolProps } from '@rbs/plugin-api';
import { BeatButtons, MeterSign, timeSignature } from './meter-beats';
import { makeMeterBlocks, readSetupMeter } from './meter-blocks';
import { MOST_BEATS, makeMeter } from './meter-model';
import type { ToolMeter } from './meter-model';
import { meterToSave, restoreMeter } from './saved-meter';
import { useMeterPlayer } from './use-meter-player';
import './meter-tool.css';

// The beat values most meters use, one press away; the boxes still take any other.
const COMMON_BEAT_VALUES: Fraction[] = [
  { top: 1, bottom: 2 },
  { top: 1, bottom: 4 },
  { top: 1, bottom: 8 },
  { top: 3, bottom: 8 },
];

function fractionText(value: Fraction): string {
  return fractionToText(makeFraction(value.top, value.bottom));
}

const COMMON_CHOICES = COMMON_BEAT_VALUES.map((value) => ({
  value: fractionText(value),
  label: fractionText(value),
}));

type BoxProps = { label: string; value: number; most?: number; change: (value: number) => void };

// Any whole number from 1, as `set-meter` allows; the beats box stops at its most.
function WholeNumberBox({ label, value, most, change }: BoxProps): ReactNode {
  return (
    <input
      type="number"
      className="meter-tool-box"
      min={1}
      max={most}
      aria-label={label}
      value={value}
      onChange={(event) => {
        const typed = Number(event.target.value);
        if (Number.isInteger(typed) && typed >= 1) change(typed);
      }}
    />
  );
}

type MeterProps = { api: PluginApi; meter: ToolMeter; change: (meter: ToolMeter) => void };

// The beat value as a fraction, like 3/8 for a dotted quarter-note beat, typed or picked from the common ones.
function BeatValueField({ api, meter, change }: MeterProps): ReactNode {
  const find = (key: string) => api.text.find(key);
  const { beatValue } = meter;
  const setValue = (value: Fraction) => {
    change(makeMeter(meter.beats, value));
  };
  return (
    <div role="group" aria-label={find('beatValue')} className="rbs-tool-section">
      <span className="rbs-tool-heading">{find('beatValue')}</span>
      <div className="meter-tool-fraction">
        <WholeNumberBox
          label={find('beatValueTop')}
          value={beatValue.top}
          change={(top) => {
            setValue({ ...beatValue, top });
          }}
        />
        <span aria-hidden="true">{find('over')}</span>
        <WholeNumberBox
          label={find('beatValueBottom')}
          value={beatValue.bottom}
          change={(bottom) => {
            setValue({ ...beatValue, bottom });
          }}
        />
      </div>
      <ToolChoices
        label={find('commonBeatValues')}
        choices={COMMON_CHOICES}
        chosen={fractionText(beatValue)}
        onChoose={(text) => {
          const [top, bottom] = text.split('/').map(Number);
          setValue({ top: top ?? 1, bottom: bottom ?? 1 });
        }}
      />
    </div>
  );
}

// A new number of beats or beat value starts again from that meter's default strong beats.
function MeterFields({ api, meter, change }: MeterProps): ReactNode {
  const find = (key: string) => api.text.find(key);
  return (
    <div className="meter-tool-fields">
      <label className="rbs-tool-section">
        <span className="rbs-tool-heading">{find('beats')}</span>
        <WholeNumberBox
          label={find('beats')}
          value={meter.beats}
          most={MOST_BEATS}
          change={(beats) => {
            change(makeMeter(beats, meter.beatValue));
          }}
        />
      </label>
      <BeatValueField api={api} meter={meter} change={change} />
      <MeterSign meter={meter} />
    </div>
  );
}

function statusWords(api: PluginApi, meter: ToolMeter, isMade: boolean): string {
  const find = (key: string) => api.text.find(key);
  if (isMade) return find('status.made');
  const { top, bottom } = timeSignature(meter);
  const sign = `${top}/${bottom}`;
  if (meter.strongBeats.length === 0) return find('status.noStrong').replace('{sign}', sign);
  return find('status.strong')
    .replace('{sign}', sign)
    .replace('{beats}', meter.strongBeats.join(', '));
}

// The meter being changed, and what the bar's actions do to it.
function useMeterTool({ api, toolWindow }: ToolProps) {
  const [setup] = useState(() => readSetupMeter(api, toolWindow.openedFrom));
  const [meter, setMeter] = useState(() => restoreMeter(toolWindow.savedWork, setup));
  const [isMade, setIsMade] = useState(false);
  const change = (changed: ToolMeter) => {
    setMeter(changed);
    setIsMade(false);
    toolWindow.saveWork(meterToSave(changed, setup));
  };
  return {
    meter,
    isMade,
    change,
    // Back to the meter the tool block holds, as when the tool opened.
    reset: () => {
      change(setup);
    },
    makeBlocks: () => {
      makeMeterBlocks(api, meter, toolWindow.openedFrom);
      setIsMade(true);
    },
  };
}

/** The Meter tool: how many beats in a bar, the beat value, and which beats are strong, to hear and write as blocks. */
export function MeterView(props: ToolProps): ReactNode {
  const { api } = props;
  const find = (key: string) => api.text.find(key);
  const { meter, isMade, change, reset, makeBlocks } = useMeterTool(props);
  const [isPlaying, setIsPlaying] = useState(false);
  const playingBeat = useMeterPlayer(api, meter, isPlaying);
  const togglePlay = () => {
    setIsPlaying(!isPlaying);
  };
  return (
    <div className="rbs-tool-recipe">
      <ToolActions
        main={{
          name: 'play',
          label: find(isPlaying ? 'stop' : 'play'),
          icon: isPlaying ? 'stop' : 'play',
          act: togglePlay,
        }}
        others={[{ name: 'make', label: find('makeBlocks'), icon: 'blocks', act: makeBlocks }]}
        more={{
          label: find('more'),
          items: [{ name: 'reset', label: find('reset'), icon: 'undo', act: reset }],
        }}
      />
      <div className="rbs-tool-recipe-body meter-tool-body">
        <MeterFields api={api} meter={meter} change={change} />
        <BeatButtons api={api} meter={meter} change={change} playingBeat={playingBeat} />
        <p className="meter-tool-hint">{find('hint')}</p>
      </div>
      <ToolStatusLine words={statusWords(api, meter, isMade)} />
    </div>
  );
}
