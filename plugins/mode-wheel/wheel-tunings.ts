import type { PluginApi } from '@rbs/plugin-api';
import type { ModeInSteps, MusicModesService, MusicTuningService } from '../music/services';
import { STEPS_PER_OCTAVE } from './mode-pattern';
import type { ModeSteps } from './mode-pattern';

/** The wheel's mode: its steps, and the tuning they are steps of: `EQUAL_STEPS`, or a tuning of music's made of ratios, like `just`. */
export type WheelMode = { steps: ModeSteps; tuning: string };

/** The tuning of a wheel in equal steps, as many as it has. */
export const EQUAL_STEPS = '';

const MIDDLE_C = { name: 'C', octave: 4 };
// Middle C in equal temperament with A4 at 440 Hz: equal steps preview from here, outside any run.
const MIDDLE_C_HZ = 440 * 2 ** (-9 / STEPS_PER_OCTAVE);
const OCTAVE_RATIO = 2;
const CENTS_PER_OCTAVE = 1200;

/** Music's tunings made of ratios, like `just` and `meantone-third`: its temperaments that are neither equal nor custom. */
export function listRatioTunings(api: PluginApi): string[] {
  const names = api.services.get<MusicTuningService>('music.tuning').temperamentNames();
  return names.filter(
    (name) => name !== 'equal' && !name.startsWith('equal-') && name !== 'custom',
  );
}

/** The tuning's choice in the list, which also keys the mode remembered for it: its name, or its step count for equal steps. */
export function tuningChoice(mode: WheelMode): string {
  return mode.tuning === EQUAL_STEPS ? String(mode.steps.length) : mode.tuning;
}

/** Music's named modes in the wheel's tuning. */
export function modesOf(api: PluginApi, mode: WheelMode): ModeInSteps[] {
  const modes = api.services.get<MusicModesService>('music.modes');
  if (mode.tuning === EQUAL_STEPS) return modes.listModesInSteps(mode.steps.length);
  return modes.listModesInTemperament(mode.tuning);
}

/** How many hertz a step above middle C sounds at: equal steps from 261.6 Hz, or music's own ratios from its base hertz for C4. */
export function hertzOfStep(api: PluginApi, mode: WheelMode, step: number): number {
  const count = mode.steps.length;
  if (mode.tuning === EQUAL_STEPS) return MIDDLE_C_HZ * OCTAVE_RATIO ** (step / count);
  const tuning = api.services.get<MusicTuningService>('music.tuning');
  const ratios = tuning.ratiosOf(mode.tuning) ?? [];
  const octaves = Math.floor(step / count);
  const ratio = ratios[step - octaves * count] ?? 1;
  return tuning.baseHertz(mode.tuning, MIDDLE_C) * ratio * OCTAVE_RATIO ** octaves;
}

/** Each step's place above the tonic in cents, for .scl files and for finding an imported mode's steps. */
export function centsOfSteps(api: PluginApi, mode: WheelMode): number[] {
  const tonicHz = hertzOfStep(api, mode, 0);
  return mode.steps.map(
    (_isIn, step) => CENTS_PER_OCTAVE * Math.log2(hertzOfStep(api, mode, step) / tonicHz),
  );
}

/** The temperament `set-temperament` plays the mode in, for Make blocks; undefined for equal steps music has no temperament for. */
export function temperamentOf(api: PluginApi, mode: WheelMode): string | undefined {
  if (mode.tuning !== EQUAL_STEPS) return mode.tuning;
  const equal = api.services.get<MusicModesService>('music.modes').listEqualTemperaments();
  return equal.find((found) => found.stepsPerOctave === mode.steps.length)?.temperament;
}

/** The letter names of the steps of a tuning of named notes, like `Db`, as a pitch slot saves them. Undefined for equal steps. */
export function stepNamesOf(api: PluginApi, mode: WheelMode): readonly string[] | undefined {
  if (mode.tuning === EQUAL_STEPS) return undefined;
  return api.services.get<MusicModesService>('music.modes').stepNames(mode.tuning);
}
