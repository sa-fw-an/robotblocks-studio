import type { ModeInSteps } from '../music/services';

/** Which steps of the octave, from the tonic, are in the mode: one for each step, so 12 for semitones. Step 0, the tonic, is always in. */
export type ModeSteps = readonly boolean[];

export const STEPS_PER_OCTAVE = 12;
// The wheel splits the octave into 5 to 55 equal steps.
export const FEWEST_STEPS = 5;
export const MOST_STEPS = 55;

/** Turns one step on or off. The tonic stays on. */
export function toggleStep(steps: ModeSteps, step: number): boolean[] {
  return steps.map((isIn, index) => (index === step && step !== 0 ? !isIn : isIn));
}

function turnOnce(steps: ModeSteps, by: number): boolean[] {
  const count = steps.length;
  return steps.map((_isIn, index) => steps[(index - by + count) % count] ?? false);
}

/** Turns the wheel one step (1 clockwise, -1 the other way), and on until a note reaches the tonic. */
export function rotateSteps(steps: ModeSteps, by: 1 | -1): boolean[] {
  let turned = turnOnce(steps, by);
  while (turned[0] !== true) turned = turnOnce(turned, by);
  return turned;
}

/** Mirrors the wheel around the tonic, so each gap upwards becomes the same gap downwards. */
export function invertSteps(steps: ModeSteps): boolean[] {
  return steps.map((_isIn, index) => steps[(steps.length - index) % steps.length] ?? false);
}

/** The wheel's steps for an octave of so many steps, with these steps above the tonic turned on. */
export function stepsOfOffsets(offsets: readonly number[], stepsPerOctave: number): boolean[] {
  return Array.from({ length: stepsPerOctave }, (_isIn, step) => offsets.includes(step));
}

/** The steps above the tonic that are in the mode, like 0 2 4 5 7 9 11 for major. */
export function offsetsOf(steps: ModeSteps): number[] {
  return steps.flatMap((isIn, step) => (isIn ? [step] : []));
}

/** Turns every step off but the tonic, keeping the steps to the octave. */
export function clearSteps(stepsPerOctave: number): boolean[] {
  return stepsOfOffsets([0], stepsPerOctave);
}

/** The first mode in music's list whose notes are these steps, like `dorian`, or undefined when none is. The list must count the same steps to the octave. */
export function findModeName(steps: ModeSteps, modes: readonly ModeInSteps[]): string | undefined {
  const pattern = steps.join(' ');
  return modes.find((mode) => stepsOfOffsets(mode.steps, steps.length).join(' ') === pattern)?.name;
}

/** The steps of a mode by music's name, like `minor` from a `set-key` block, or undefined for a name music doesn't know. */
export function stepsOfMode(name: string, modes: readonly ModeInSteps[]): boolean[] | undefined {
  const mode = modes.find((found) => found.name === name);
  return mode === undefined ? undefined : stepsOfOffsets(mode.steps, mode.stepsPerOctave);
}

/** A mode with no name moved to another number of steps: each note goes to the nearest step there, and notes that meet count once. */
export function rescaleSteps(steps: ModeSteps, stepsPerOctave: number): boolean[] {
  const offsets = offsetsOf(steps).map(
    (step) => Math.round((step * stepsPerOctave) / steps.length) % stepsPerOctave,
  );
  return stepsOfOffsets(offsets, stepsPerOctave);
}
