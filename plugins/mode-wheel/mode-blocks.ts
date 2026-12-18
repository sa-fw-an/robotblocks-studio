import type { NewBlock } from '@rbs/plugin-api';
import { STEPS_PER_OCTAVE, offsetsOf } from './mode-pattern';
import type { ModeSteps } from './mode-pattern';

// The wheel's words for the 12 steps from the tonic, in solfège like the app's default pitch names.
const STEP_WORDS = ['do', 'do♯', 're', 're♯', 'mi', 'fa', 'fa♯', 'sol', 'sol♯', 'la', 'la♯', 'ti'];
// Letters, not solfège, in the blocks: with movable do on, `do` would be the key's tonic, not C.
const STEP_LETTERS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
// `define-mode` counts each pitch by its place in the octave from C4, so octave 4 keeps the steps as they are.
const MODE_OCTAVE = 4;
const EQUAL_TEMPERAMENT = 'equal';

/** The name of a step as people read it: its note in a tuning of named notes, like `D♭`, else `fa♯` in 12 steps, else its number from the tonic, like `7`. */
export function stepWord(
  step: number,
  stepsPerOctave: number,
  stepNames: readonly string[] | undefined,
): string {
  const letters = stepNames?.[step];
  if (letters !== undefined) {
    return letters.slice(0, 1) + letters.slice(1).replaceAll('#', '♯').replaceAll('b', '♭');
  }
  if (stepsPerOctave !== STEPS_PER_OCTAVE) return String(step);
  return STEP_WORDS[step] ?? '';
}

function pitchBlock(letters: string): NewBlock {
  return { name: 'music.pitch', slots: { pitch: { name: letters, octave: MODE_OCTAVE } } };
}

// In other equal temperaments a pitch number is one of its steps from C4, so step 7 of 19 is pitch number 7.
function pitchNumberBlock(step: number): NewBlock {
  return { name: 'music.pitch-number', slots: { number: step } };
}

/** What Make blocks writes: the steps, the mode's name, the temperament it plays in, and the steps' letter names in a tuning of named notes. */
export type ModeForBlocks = {
  steps: ModeSteps;
  name: string;
  temperament: string;
  stepNames: readonly string[] | undefined;
};

function pitchesOf({ steps, stepNames }: ModeForBlocks): NewBlock[] {
  const offsets = offsetsOf(steps);
  if (stepNames !== undefined) return offsets.map((step) => pitchBlock(stepNames[step] ?? 'C'));
  if (steps.length !== STEPS_PER_OCTAVE) return offsets.map(pitchNumberBlock);
  return offsets.map((step) => pitchBlock(STEP_LETTERS[step] ?? 'C'));
}

/** The blocks that make the mode, so `set-key` can use it by its name: `define-mode` with a pitch for each step. In any temperament but 12 equal steps, `set-temperament` to it comes first. */
export function defineModeBlocks(mode: ModeForBlocks): NewBlock[] {
  const defineMode = {
    name: 'music.define-mode',
    slots: { name: mode.name },
    inside: { do: pitchesOf(mode) },
  };
  if (mode.temperament === EQUAL_TEMPERAMENT) return [defineMode];
  const tuning = {
    name: 'music.set-temperament',
    slots: { temperament: mode.temperament, base: { name: 'C', octave: MODE_OCTAVE } },
  };
  return [tuning, defineMode];
}
