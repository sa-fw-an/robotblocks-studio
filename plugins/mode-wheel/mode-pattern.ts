/** Which of the 12 semitones above the tonic are in the mode. Step 0, the tonic, is always in (v3 modewidget.js). */
export type ModeSteps = readonly boolean[];

export const STEPS_PER_OCTAVE = 12;
const MAJOR_GAPS = [2, 2, 1, 2, 2, 2, 1];
const PENTATONIC_GAPS = [2, 2, 3, 2, 3];

/** The semitone gaps between the notes of a mode, back round to the octave: major is 2 2 1 2 2 2 1. */
export function gapsOf(steps: ModeSteps): number[] {
  const inMode = steps.flatMap((isIn, step) => (isIn ? [step] : []));
  return inMode.map((step, index) => (inMode[index + 1] ?? STEPS_PER_OCTAVE) - step);
}

/** The mode with these gaps, starting at the tonic. */
function stepsFromGaps(gaps: readonly number[]): boolean[] {
  const steps = Array.from({ length: STEPS_PER_OCTAVE }, () => false);
  let step = 0;
  for (const gap of gaps) {
    steps[step] = true;
    step += gap;
  }
  return steps;
}

/** Turns one step on or off. The tonic stays on. */
export function toggleStep(steps: ModeSteps, step: number): boolean[] {
  return steps.map((isIn, index) => (index === step && step !== 0 ? !isIn : isIn));
}

/** Turns every step off but the tonic. */
export function clearSteps(): boolean[] {
  return stepsFromGaps([STEPS_PER_OCTAVE]);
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

function rotateGaps(gaps: readonly number[], by: number): number[] {
  return [...gaps.slice(by), ...gaps.slice(0, by)];
}

// The church modes are the turns of major, and minor pentatonic a turn of major pentatonic, so no table is needed.
const NAMED_GAPS: Record<string, readonly number[]> = {
  major: MAJOR_GAPS,
  dorian: rotateGaps(MAJOR_GAPS, 1),
  phrygian: rotateGaps(MAJOR_GAPS, 2),
  lydian: rotateGaps(MAJOR_GAPS, 3),
  mixolydian: rotateGaps(MAJOR_GAPS, 4),
  'natural-minor': rotateGaps(MAJOR_GAPS, 5),
  locrian: rotateGaps(MAJOR_GAPS, 6),
  'major-pentatonic': PENTATONIC_GAPS,
  'minor-pentatonic': rotateGaps(PENTATONIC_GAPS, 4),
  'whole-tone': [2, 2, 2, 2, 2, 2],
  chromatic: Array.from({ length: STEPS_PER_OCTAVE }, () => 1),
};

// Music's other names for the same modes, as `set-key` may use them.
const OTHER_NAMES: Record<string, string> = {
  ionian: 'major',
  minor: 'natural-minor',
  aeolian: 'natural-minor',
};

/** The mode's name, like `dorian`, or undefined when the wheel knows no name for it. */
export function findModeName(steps: ModeSteps): string | undefined {
  const gaps = gapsOf(steps).join(' ');
  return Object.keys(NAMED_GAPS).find((name) => NAMED_GAPS[name]?.join(' ') === gaps);
}

/** The steps of a named mode, like `minor` from a `set-key` block, or undefined for a name the wheel doesn't know. */
export function stepsOfMode(name: string): boolean[] | undefined {
  const gaps = NAMED_GAPS[OTHER_NAMES[name] ?? name];
  return gaps === undefined ? undefined : stepsFromGaps(gaps);
}
