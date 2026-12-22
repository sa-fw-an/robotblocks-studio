import type { KeyboardEvent, ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { rangeOf, stepFrequency } from './frequencies';
import type { SliderRange } from './frequencies';
import type { SlideHands } from './use-slide-recorder';

const UP_KEYS = ['ArrowUp', 'ArrowRight'];
const DOWN_KEYS = ['ArrowDown', 'ArrowLeft'];

type SliderProps = {
  label: string;
  hertzText: string;
  hz: number;
  range: SliderRange;
  stepsPerOctave: number;
  hands: SlideHands;
  setHz: (hz: number) => void;
  moveTo: (hz: number) => void;
};

// The arrow keys move by the chosen step, not by the browser's own; Shift moves a whole octave.
function FrequencySlider(props: SliderProps): ReactNode {
  const { hz, range, hands, stepsPerOctave } = props;
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // The tool window uses Alt with the arrows.
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const isUp = UP_KEYS.includes(event.key);
    if (!isUp && !DOWN_KEYS.includes(event.key)) return;
    event.preventDefault();
    const steps = event.shiftKey ? stepsPerOctave : 1;
    props.moveTo(stepFrequency(hz, isUp ? steps : -steps, range, stepsPerOctave));
  };
  return (
    <input
      type="range"
      aria-label={props.label}
      aria-valuetext={props.hertzText}
      min={range.lowest}
      max={range.highest}
      step="any"
      value={hz}
      className="pitch-slider-track"
      onKeyDown={onKeyDown}
      onPointerDown={() => {
        hands.press(hz);
      }}
      onPointerUp={hands.letGo}
      onPointerCancel={hands.letGo}
      onBlur={hands.letGo}
      onChange={(event) => {
        const changed = Number(event.target.value);
        props.setHz(changed);
        hands.slide(changed);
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
  stepsPerOctave: number;
  isSounding: boolean;
  hands: SlideHands;
  setHz: (hz: number) => void;
};

/** One slider from an octave below its starting frequency to an octave above, with Move up, Move down and Reset. */
export function SliderColumn(props: ColumnProps): ReactNode {
  const { api, number, hz, startingHz, stepsPerOctave, hands, setHz } = props;
  const range = rangeOf(startingHz);
  const moveTo = (changed: number) => {
    setHz(changed);
    hands.step(changed);
  };
  const label = api.text.find('slider').replace('{number}', String(number));
  const hertzText = api.text.find('hertz').replace('{hertz}', hz.toFixed(2));
  const sliderProps = { label, hertzText, hz, range, stepsPerOctave, hands, setHz, moveTo };
  const stepped = (steps: number) => stepFrequency(hz, steps, range, stepsPerOctave);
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
      <MoveButton words={api.text.find('moveUp')} to={stepped(1)} moveTo={moveTo} />
      <FrequencySlider {...sliderProps} />
      <MoveButton words={api.text.find('moveDown')} to={stepped(-1)} moveTo={moveTo} />
      <MoveButton words={api.text.find('reset')} to={startingHz} moveTo={moveTo} />
    </div>
  );
}
