import type { PlainValue } from '@rbs/plugin-api';
import type { FoundBlock } from '../tools/services';

/** The frequencies one slider can reach: an octave below its starting frequency to an octave above. */
export type SliderRange = { lowest: number; highest: number };

// The pitch slider block holds hertz 392 when nothing else is inside.
const DEFAULT_HZ = 392;
const OCTAVE = 2;
const DEFAULT_STEPS_PER_OCTAVE = 12;

/** How finely the arrow keys and the buttons move, in equal steps per octave: a semitone, a quarter tone, 10 cents and 1 cent. */
export const STEP_CHOICES = [DEFAULT_STEPS_PER_OCTAVE, 24, 120, 1200];

/** A frequency for each hertz block in the tool block's mouth, in their order; 392 when there are none. */
export function readSetupFrequencies(setup: readonly FoundBlock[]): number[] {
  const frequencies = setup.flatMap(({ block }) => {
    const hz = block.slots?.hz;
    return block.name === 'music.hertz' && typeof hz === 'number' && hz > 0 ? [hz] : [];
  });
  return frequencies.length > 0 ? frequencies : [DEFAULT_HZ];
}

export function rangeOf(startingHz: number): SliderRange {
  return { lowest: startingHz / OCTAVE, highest: startingHz * OCTAVE };
}

/** The step size the browser kept, when it is still a choice; else a semitone. */
export function readStepChoice(kept: PlainValue | undefined): number {
  return STEP_CHOICES.find((choice) => choice === kept) ?? DEFAULT_STEPS_PER_OCTAVE;
}

/** The frequency `steps` steps from the nearest one, counted up from the range's lowest, kept inside the range. */
export function stepFrequency(
  hz: number,
  steps: number,
  range: SliderRange,
  stepsPerOctave: number,
): number {
  const nearestStep = Math.round(Math.log2(hz / range.lowest) * stepsPerOctave);
  const stepped = range.lowest * OCTAVE ** ((nearestStep + steps) / stepsPerOctave);
  return Math.min(range.highest, Math.max(range.lowest, stepped));
}
