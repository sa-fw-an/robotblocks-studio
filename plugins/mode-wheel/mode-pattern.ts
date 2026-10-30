import type { NamedMode } from '../music/services';

/** Which of the 12 semitones above the tonic are in the mode. Step 0, the tonic, is always in (v3 modewidget.js). */
export type ModeSteps = readonly boolean[];

export const STEPS_PER_OCTAVE = 12;

/** The semitone gaps between the notes of a mode, back round to the octave: major is 2 2 1 2 2 2 1. */
export function gapsOf(steps: ModeSteps): number[] {
  const inMode = steps.flatMap((isIn, step) => (isIn ? [step] : []));
  return inMode.map((step, index) => (inMode[index + 1] ?? STEPS_PER_OCTAVE) - step);
}

/** Turns one step on or off. The tonic stays on. */
export function toggleStep(steps: ModeSteps, step: number): boolean[] {
  return steps.map((isIn, index) => (index === step && step !== 0 ? !isIn : isIn));
}

function turnOnce(steps: ModeSteps, by: number): boolean[] {
  return steps.map(
    (_isIn, index) => steps[(index - by + STEPS_PER_OCTAVE) % STEPS_PER_OCTAVE] ?? false,
  );
}

/** Turns the wheel one step (1 clockwise, -1 the other way), and on until a note reaches the tonic, as v3 does. */
export function rotateSteps(steps: ModeSteps, by: 1 | -1): boolean[] {
  let turned = turnOnce(steps, by);
  while (turned[0] !== true) turned = turnOnce(turned, by);
  return turned;
}

/** Mirrors the wheel around the tonic, so each gap upwards becomes the same gap downwards. */
export function invertSteps(steps: ModeSteps): boolean[] {
  return steps.map((_isIn, index) => steps[(STEPS_PER_OCTAVE - index) % STEPS_PER_OCTAVE] ?? false);
}

/** The wheel's steps for a mode from music's list: the semitones of its notes above the tonic turned on. */
export function stepsOfSemitones(semitones: readonly number[]): boolean[] {
  return Array.from({ length: STEPS_PER_OCTAVE }, (_isIn, step) => semitones.includes(step));
}

/** Turns every step off but the tonic. */
export function clearSteps(): boolean[] {
  return stepsOfSemitones([0]);
}

/** The first mode in music's list whose notes are these steps, like `dorian`, or undefined when none is. */
export function findModeName(steps: ModeSteps, modes: readonly NamedMode[]): string | undefined {
  const pattern = steps.join(' ');
  return modes.find((mode) => stepsOfSemitones(mode.semitones).join(' ') === pattern)?.name;
}

/** The steps of a mode by music's name, like `minor` from a `set-key` block, or undefined for a name music doesn't know. */
export function stepsOfMode(name: string, modes: readonly NamedMode[]): boolean[] | undefined {
  const mode = modes.find((found) => found.name === name);
  return mode === undefined ? undefined : stepsOfSemitones(mode.semitones);
}
