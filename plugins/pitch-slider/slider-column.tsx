import { useRef } from 'react';
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { rangeOf, stepFrequency, stepsForKey } from './frequencies';
import type { SliderRange } from './frequencies';
import { playTone } from './slider-blocks';

const COLUMN_STYLE: CSSProperties = { display: 'grid', gap: 8, justifyItems: 'center' };
// Vertical, with the low end at the bottom; the tool window's own input look doesn't suit a slider.
const SLIDER_STYLE: CSSProperties = {
  writingMode: 'vertical-lr',
  direction: 'rtl',
  width: 44,
  height: 200,
  padding: 0,
  border: 'none',
  background: 'transparent',
  accentColor: 'var(--ui-accent)',
};
// While dragging, a short tone sounds at most this often, so the sound follows the slider without piling up.
const DRAG_TONE_MILLISECONDS = 120;
const DRAG_TONE_BEATS = 0.25;
const KEY_TONE_BEATS = 1;
const UP_KEYS = ['ArrowUp', 'ArrowRight'];
const DOWN_KEYS = ['ArrowDown', 'ArrowLeft'];

type SliderProps = {
  api: PluginApi;
  label: string;
  hertzText: string;
  hz: number;
  range: SliderRange;
  setHz: (hz: number) => void;
  moveTo: (hz: number) => void;
};

// The arrow keys move by semitones, not by the browser's own small steps (v3 keyHandler).
function FrequencySlider({ api, label, hertzText, hz, range, setHz, moveTo }: SliderProps) {
  const lastDragTone = useRef(0);
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const isUp = UP_KEYS.includes(event.key);
    if (!isUp && !DOWN_KEYS.includes(event.key)) return;
    event.preventDefault();
    const steps = stepsForKey(event.shiftKey);
    moveTo(stepFrequency(hz, isUp ? steps : -steps, range));
  };
  return (
    <input
      type="range"
      aria-label={label}
      aria-valuetext={hertzText}
      min={range.lowest}
      max={range.highest}
      step="any"
      value={hz}
      style={SLIDER_STYLE}
      onKeyDown={onKeyDown}
      onChange={(event) => {
        const changed = Number(event.target.value);
        setHz(changed);
        if (performance.now() - lastDragTone.current < DRAG_TONE_MILLISECONDS) return;
        lastDragTone.current = performance.now();
        playTone(api, changed, DRAG_TONE_BEATS);
      }}
    />
  );
}

type ColumnProps = {
  api: PluginApi;
  number: number;
  hz: number;
  startingHz: number;
  setHz: (hz: number) => void;
};

/** One slider from an octave below its starting frequency to an octave above, with Move up, Move down and Reset (v3 MakeToolbar). */
export function SliderColumn({ api, number, hz, startingHz, setHz }: ColumnProps): ReactNode {
  const range = rangeOf(startingHz);
  const moveTo = (changed: number) => {
    setHz(changed);
    playTone(api, changed, KEY_TONE_BEATS);
  };
  const label = api.text.find('slider').replace('{number}', String(number));
  const hertzText = api.text.find('hertz').replace('{hertz}', hz.toFixed(2));
  const sliderProps = { api, label, hertzText, hz, range, setHz, moveTo };
  return (
    <div role="group" aria-label={label} style={COLUMN_STYLE}>
      <span aria-hidden="true">{hertzText}</span>
      <button
        type="button"
        onClick={() => {
          moveTo(stepFrequency(hz, 1, range));
        }}
      >
        {api.text.find('moveUp')}
      </button>
      <FrequencySlider {...sliderProps} />
      <button
        type="button"
        onClick={() => {
          moveTo(stepFrequency(hz, -1, range));
        }}
      >
        {api.text.find('moveDown')}
      </button>
      <button
        type="button"
        onClick={() => {
          moveTo(startingHz);
        }}
      >
        {api.text.find('reset')}
      </button>
    </div>
  );
}
