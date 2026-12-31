import type { ReactNode } from 'react';
import { Dropdown } from '@rbs/plugin-api';
import type { DropdownOption, PluginApi } from '@rbs/plugin-api';
import type { ModeInSteps, MusicModesService } from '../music/services';
import {
  FEWEST_STEPS,
  MOST_STEPS,
  STEPS_PER_OCTAVE,
  findModeName,
  rescaleSteps,
  stepsOfMode,
} from './mode-pattern';
import { blankMode } from './start-mode';
import type { useModeSteps } from './use-mode-wheel';
import { EQUAL_STEPS, modesOf, tuningChoice } from './wheel-tunings';
import type { WheelMode } from './wheel-tunings';

const STEP_COUNTS = Array.from(
  { length: MOST_STEPS - FEWEST_STEPS + 1 },
  (_count, at) => FEWEST_STEPS + at,
);

type TuningPickerProps = {
  api: PluginApi;
  wheel: ReturnType<typeof useModeSteps>;
  modes: readonly ModeInSteps[];
  ratioTunings: readonly string[];
};

// Equal steps music has a temperament for come first, since they can become blocks, then the other
// equal steps, then music's tunings made of ratios.
function tuningOptions(api: PluginApi, ratioTunings: readonly string[]): DropdownOption[] {
  const equal = api.services.get<MusicModesService>('music.modes').listEqualTemperaments();
  const playable = equal.map((found) => found.stepsPerOctave);
  const option = (count: number, group: string) => ({
    value: String(count),
    label: api.text.find('stepCount').replace('{count}', String(count)),
    group: api.text.find(group),
  });
  const others = STEP_COUNTS.filter((count) => !playable.includes(count));
  const ratios = ratioTunings.map((name) => ({
    value: name,
    label: api.text.find(`tunings.${name}`),
    group: api.text.find('ratioTunings'),
  }));
  return [
    ...playable.map((count) => option(count, 'blocksToo')),
    ...others.map((count) => option(count, 'hearOnly')),
    ...ratios,
  ];
}

// A choice is a step count for equal steps, or the name of a tuning made of ratios.
function blankOfChoice(api: PluginApi, choice: string): WheelMode {
  const count = Number(choice);
  if (Number.isInteger(count)) return blankMode(api, EQUAL_STEPS, count);
  return blankMode(api, choice, STEPS_PER_OCTAVE);
}

// Back in a tuning, its last mode comes back. Else a named mode stays the same mode in the new
// tuning, and any other mode moves each note to the nearest new step.
function stepsInTuning(props: TuningPickerProps, choice: string, target: WheelMode): boolean[] {
  const { api, wheel, modes } = props;
  const remembered = wheel.rememberedFor(choice);
  if (remembered !== undefined) return [...remembered];
  const name = findModeName(wheel.steps, modes);
  const named = name === undefined ? undefined : stepsOfMode(name, modesOf(api, target));
  return named ?? rescaleSteps(wheel.steps, target.steps.length);
}

/** Picks the wheel's tuning: 5 to 55 equal steps, or one of music's tunings made of ratios. One change Undo takes back. */
export function TuningPicker(props: TuningPickerProps): ReactNode {
  const { api, wheel } = props;
  const label = api.text.find('stepsPerOctave');
  const now = tuningChoice(wheel.mode);
  return (
    <label className="rbs-tool-field">
      {label}
      <Dropdown
        label={label}
        options={tuningOptions(api, props.ratioTunings)}
        value={now}
        onChange={(choice) => {
          if (choice === now) return;
          const target = blankOfChoice(api, choice);
          wheel.retune({ steps: stepsInTuning(props, choice, target), tuning: target.tuning });
        }}
      />
    </label>
  );
}
