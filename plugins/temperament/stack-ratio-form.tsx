import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Fraction, PluginApi } from '@rbs/plugin-api';
import { MOST_TIMES, readStackRatio } from './stacked-ratio';

type StackRatioFormProps = {
  api: PluginApi;
  // The cents of the octave the custom temperament repeats at; a ratio must be below it.
  octaveCents: number;
  stack: (ratio: Fraction, times: number) => void;
};

// A fifth stacked 11 times gives the 12 notes of a Pythagorean scale.
const START_RATIO = '3/2';
const START_TIMES = 11;

type TimesBoxProps = { label: string; times: number; setTimes: (times: number) => void };

function TimesBox({ label, times, setTimes }: TimesBoxProps): ReactNode {
  return (
    <label className="rbs-tool-row">
      {label}
      <input
        type="number"
        min={1}
        max={MOST_TIMES}
        step={1}
        value={times}
        onChange={(event) => {
          setTimes(Number(event.target.value));
        }}
      />
    </label>
  );
}

/** The ratio-repeated edit: stack one ratio this many times, each folded into the octave, as new steps. */
export function StackRatioForm({ api, octaveCents, stack }: StackRatioFormProps): ReactNode {
  const [typed, setTyped] = useState(START_RATIO);
  const [times, setTimes] = useState(START_TIMES);
  const ratio = readStackRatio(typed, octaveCents);
  const canStack =
    ratio !== undefined && Number.isInteger(times) && times >= 1 && times <= MOST_TIMES;
  return (
    <form
      className="rbs-tool-row"
      aria-label={api.text.find('stackRatio')}
      onSubmit={(event) => {
        event.preventDefault();
        if (canStack) stack(ratio, times);
      }}
    >
      <label className="rbs-tool-row">
        {api.text.find('ratio')}
        <input
          value={typed}
          size={6}
          onChange={(event) => {
            setTyped(event.target.value);
          }}
        />
      </label>
      <TimesBox label={api.text.find('times')} times={times} setTimes={setTimes} />
      <button type="submit" disabled={!canStack}>
        {api.text.find('stack')}
      </button>
    </form>
  );
}
