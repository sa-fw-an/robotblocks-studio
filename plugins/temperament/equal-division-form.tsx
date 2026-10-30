import { useState } from 'react';
import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { EqualDivision } from './custom-ratios';

// v3's equal edit allows at most this many divisions (temperament.js MAX_DIVISIONS).
const MOST_DIVISIONS = 57;

type NumberBoxProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  change: (value: number) => void;
};

function NumberBox({ label, value, min, max, change }: NumberBoxProps): ReactNode {
  return (
    <label className="rbs-tool-row">
      {label}
      <input
        type="number"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(event) => {
          change(Number(event.target.value));
        }}
      />
    </label>
  );
}

type EqualDivisionFormProps = {
  api: PluginApi;
  // How many steps the custom temperament has; the step after the last is the octave.
  stepCount: number;
  divide: (division: EqualDivision) => void;
};

// The three boxes, by the part of the division each sets and the key of its words.
const BOXES = [
  { part: 'from', words: 'fromStep', min: 0 },
  { part: 'to', words: 'toStep', min: 0 },
  { part: 'divisions', words: 'divisions', min: 1 },
] as const;

/** v3's equal-division edit: from one step to another, or the whole octave when both are the same, in equal steps. */
export function EqualDivisionForm({ api, stepCount, divide }: EqualDivisionFormProps): ReactNode {
  const [division, setDivision] = useState<EqualDivision>({ from: 0, to: 0, divisions: stepCount });
  const maxOf = (part: keyof EqualDivision) => (part === 'divisions' ? MOST_DIVISIONS : stepCount);
  const canDivide = BOXES.every(({ part, min }) => {
    const value = division[part];
    return Number.isInteger(value) && value >= min && value <= maxOf(part);
  });
  return (
    <form
      className="rbs-tool-row"
      aria-label={api.text.find('equalDivision')}
      onSubmit={(event) => {
        event.preventDefault();
        if (canDivide) divide(division);
      }}
    >
      {BOXES.map(({ part, words, min }) => (
        <NumberBox
          key={part}
          label={api.text.find(words)}
          value={division[part]}
          min={min}
          max={maxOf(part)}
          change={(value) => {
            setDivision({ ...division, [part]: value });
          }}
        />
      ))}
      <button type="submit" disabled={!canDivide}>
        {api.text.find('divide')}
      </button>
    </form>
  );
}
