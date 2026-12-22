import { isPlainObject } from '@rbs/plugin-api';
import type { PlainValue, PluginApi, ToolWindow } from '@rbs/plugin-api';
import type { MusicModesService } from '../music/services';
import type { FoundBlock, ToolsService } from '../tools/services';
import {
  FEWEST_STEPS,
  MOST_STEPS,
  STEPS_PER_OCTAVE,
  clearSteps,
  stepsOfMode,
} from './mode-pattern';
import { EQUAL_STEPS, listRatioTunings, modesOf } from './wheel-tunings';
import type { WheelMode } from './wheel-tunings';

function isStepList(saved: PlainValue | undefined): saved is boolean[] {
  return (
    Array.isArray(saved) &&
    saved.length >= FEWEST_STEPS &&
    saved.length <= MOST_STEPS &&
    saved.every((isIn) => typeof isIn === 'boolean') &&
    saved[0] === true
  );
}

/** A wheel in this tuning with only the tonic in: equal steps by count, or a tuning of music's by name. */
export function blankMode(api: PluginApi, tuning: string, stepsPerOctave: number): WheelMode {
  if (tuning === EQUAL_STEPS) return { steps: clearSteps(stepsPerOctave), tuning };
  const modes = api.services.get<MusicModesService>('music.modes');
  const count = modes.listModesInTemperament(tuning)[0]?.stepsPerOctave ?? STEPS_PER_OCTAVE;
  return { steps: clearSteps(count), tuning };
}

/** A kept mode, its steps and tuning; an older wheel kept only the steps. Undefined when it isn't one. */
export function readWheelMode(
  api: PluginApi,
  saved: PlainValue | undefined,
): WheelMode | undefined {
  if (isStepList(saved)) return { steps: saved, tuning: EQUAL_STEPS };
  if (!isPlainObject(saved) || !isStepList(saved.steps)) return undefined;
  const { steps, tuning } = saved;
  if (tuning === EQUAL_STEPS) return { steps, tuning };
  if (typeof tuning !== 'string' || !listRatioTunings(api).includes(tuning)) return undefined;
  return blankMode(api, tuning, steps.length).steps.length === steps.length
    ? { steps, tuning }
    : undefined;
}

// A `set-temperament` inside the tool block picks the tuning: equal steps, or one made of ratios.
function setupTuning(api: PluginApi, temperament: string): WheelMode | undefined {
  const modes = api.services.get<MusicModesService>('music.modes');
  const equal = modes.listEqualTemperaments().find((found) => found.temperament === temperament);
  if (equal !== undefined) return blankMode(api, EQUAL_STEPS, equal.stepsPerOctave);
  if (!listRatioTunings(api).includes(temperament)) return undefined;
  return blankMode(api, temperament, STEPS_PER_OCTAVE);
}

function slotOf(setup: readonly FoundBlock[], block: string, slot: string): unknown {
  return setup.find((found) => found.block.name === block)?.block.slots?.[slot];
}

/** The mode and temperament the tool block's `set-key` and `set-temperament` name, each '' when it names none. */
export function readSetup(api: PluginApi, toolWindow: ToolWindow) {
  const tools = api.services.get<ToolsService>('tools');
  const setup = tools.listSetup(api.program.read(), toolWindow.openedFrom);
  const mode = slotOf(setup, 'music.set-key', 'mode');
  const temperament = slotOf(setup, 'music.set-temperament', 'temperament');
  return {
    mode: typeof mode === 'string' ? mode : '',
    temperament: typeof temperament === 'string' ? temperament : '',
  };
}

// The mode the project keeps for the tool block, while the blocks inside it are as they were then.
function readKept(api: PluginApi, toolWindow: ToolWindow): WheelMode | undefined {
  const kept = toolWindow.savedWork;
  if (!isPlainObject(kept) || !isPlainObject(kept.setup)) return undefined;
  const { mode, temperament } = readSetup(api, toolWindow);
  const isSameSetup = kept.setup.mode === mode && kept.setup.temperament === temperament;
  return isSameSetup ? readWheelMode(api, kept) : undefined;
}

// A `set-key` picks the mode in that tuning. Without either, the wheel starts from the last mode, else from major in 12 steps.
function firstMode(api: PluginApi, toolWindow: ToolWindow): WheelMode {
  const setup = readSetup(api, toolWindow);
  const tuned = setupTuning(api, setup.temperament);
  const start = tuned ?? blankMode(api, EQUAL_STEPS, STEPS_PER_OCTAVE);
  const modes = modesOf(api, start);
  const fromSetup = stepsOfMode(setup.mode, modes);
  if (fromSetup !== undefined) return { ...start, steps: fromSetup };
  const saved = tuned === undefined ? readWheelMode(api, toolWindow.saved) : undefined;
  return saved ?? { ...start, steps: stepsOfMode('major', modes) ?? start.steps };
}

/** The mode the wheel opens with: the one kept in the project for its tool block, else a first one. */
export function startMode(api: PluginApi, toolWindow: ToolWindow): WheelMode {
  return readKept(api, toolWindow) ?? firstMode(api, toolWindow);
}
