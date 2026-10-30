import { useState } from 'react';
import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { writtenStep } from './temperament-steps';
import type { TemperamentStep } from './temperament-steps';

type OctaveFormProps = {
  api: PluginApi;
  // The octave the custom temperament repeats at now, like 2/1.
  octave: TemperamentStep;
  changeOctave: (octave: TemperamentStep) => void;
};

/** v3's octave space edit: a new ratio for the custom temperament to repeat at, like 3/1. */
export function OctaveForm({ api, octave, changeOctave }: OctaveFormProps): ReactNode {
  const [typed, setTyped] = useState(octave.ratioText);
  const typedOctave = writtenStep(typed.trim());
  // A ratio that can't be read counts as 1/1, which is never an octave.
  const canChange = typedOctave.ratio > 1 && typedOctave.ratio !== octave.ratio;
  return (
    <form
      className="rbs-tool-row"
      aria-label={api.text.find('octaveSpace')}
      onSubmit={(event) => {
        event.preventDefault();
        if (canChange) changeOctave(typedOctave);
      }}
    >
      <label className="rbs-tool-row">
        {api.text.find('octaveSpace')}
        <input
          value={typed}
          size={8}
          onChange={(event) => {
            setTyped(event.target.value);
          }}
        />
      </label>
      <button type="submit" disabled={!canChange}>
        {api.text.find('changeOctave')}
      </button>
    </form>
  );
}
