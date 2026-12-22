import { isList, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import type { SlideStep } from './slide-path';

/** What the project keeps of the tool: its sliders, the frequencies the hertz blocks gave, the recording, and the ids of the blocks made of it, which the `tools` service checks. */
export type SliderWork = {
  frequencies: readonly number[];
  setup: readonly number[];
  recording: readonly SlideStep[];
  made: PlainValue | undefined;
};

/** The tool's work as the project keeps it. */
export function workToSave({ frequencies, setup, recording, made }: SliderWork): PlainValue {
  return {
    frequencies: [...frequencies],
    setup: [...setup],
    recording: recording.map(({ hz, sixteenths }) => ({ hz, sixteenths })),
    made: made ?? [],
  };
}

function isHertz(hz: PlainValue | undefined): hz is number {
  return typeof hz === 'number' && hz > 0;
}

// The kept frequencies, while the tool block's hertz blocks are as they were then; else the setup.
function restoreSliders(kept: PlainValue | undefined, setup: readonly number[]): number[] {
  if (!isPlainObject(kept) || JSON.stringify(kept.setup) !== JSON.stringify(setup)) {
    return [...setup];
  }
  const { frequencies } = kept;
  if (!isList(frequencies) || frequencies.length !== setup.length) return [...setup];
  return frequencies.every(isHertz) ? [...frequencies] : [...setup];
}

// Kept work comes from a project file, so each step is checked before it is used.
function readStep(kept: PlainValue): SlideStep | undefined {
  if (!isPlainObject(kept)) return undefined;
  const { hz, sixteenths } = kept;
  if (hz !== null && !isHertz(hz)) return undefined;
  const isLength = typeof sixteenths === 'number' && Number.isInteger(sixteenths) && sixteenths > 0;
  return isLength ? { hz, sixteenths } : undefined;
}

// The kept recording, when every step of it reads back; else none.
function restoreRecording(kept: PlainValue | undefined): SlideStep[] {
  if (!isPlainObject(kept) || !isList(kept.recording)) return [];
  const steps = kept.recording.map(readStep);
  return steps.every((step) => step !== undefined) ? steps : [];
}

/** The tool's work from what the project kept, in a tool block whose hertz blocks give `setup`. */
export function restoreWork(kept: PlainValue | undefined, setup: readonly number[]): SliderWork {
  return {
    frequencies: restoreSliders(kept, setup),
    setup,
    recording: restoreRecording(kept),
    made: isPlainObject(kept) ? kept.made : undefined,
  };
}
