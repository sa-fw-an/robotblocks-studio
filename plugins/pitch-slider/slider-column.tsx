import { useRef } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { rangeOf, stepFrequency, stepsForKey } from './frequencies';
import type { SliderRange } from './frequencies';
import { playTone } from './slider-blocks';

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

// The arrow keys move by semitones, not by the browser's own small steps.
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
      className="pitch-slider-track"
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

type MoveButtonProps = { words: string; to: number; moveTo: (hz: number) => void };

// A button that moves the slider to one frequency and plays it.
function MoveButton({ words, to, moveTo }: MoveButtonProps): ReactNode {
  return (
    <button
      type="button"
      onClick={() => {
        moveTo(to);
      }}
    >
      {words}
    </button>
  );
}

type ColumnProps = {
  api: PluginApi;
  number: number;
  hz: number;
  startingHz: number;
  isSounding: boolean;
  setHz: (hz: number) => void;
};

/** One slider from an octave below its starting frequency to an octave above, with Move up, Move down and Reset. */
export function SliderColumn(props: ColumnProps): ReactNode {
  const { api, number, hz, startingHz, setHz } = props;
  const range = rangeOf(startingHz);
  const moveTo = (changed: number) => {
    setHz(changed);
    playTone(api, changed, KEY_TONE_BEATS);
  };
  const label = api.text.find('slider').replace('{number}', String(number));
  const hertzText = api.text.find('hertz').replace('{hertz}', hz.toFixed(2));
  const sliderProps = { api, label, hertzText, hz, range, setHz, moveTo };
  return (
    <div
      role="group"
      aria-label={label}
      className="pitch-slider-column"
      data-sounding={props.isSounding || undefined}
    >
      <span aria-hidden="true" className="pitch-slider-hertz">
        {hertzText}
      </span>
      <MoveButton
        words={api.text.find('moveUp')}
        to={stepFrequency(hz, 1, range)}
        moveTo={moveTo}
      />
      <FrequencySlider {...sliderProps} />
      <MoveButton
        words={api.text.find('moveDown')}
        to={stepFrequency(hz, -1, range)}
        moveTo={moveTo}
      />
      <MoveButton words={api.text.find('reset')} to={startingHz} moveTo={moveTo} />
    </div>
  );
}
