import type { NewBlock } from '../tools/services';
import type { ModeSteps } from './mode-pattern';

// The wheel's words for the 12 steps from the tonic, in solfège like the app's default pitch names.
const STEP_WORDS = ['do', 'do♯', 're', 're♯', 'mi', 'fa', 'fa♯', 'sol', 'sol♯', 'la', 'la♯', 'ti'];
// Letters, not solfège, in the blocks: with movable do on, `do` would be the key's tonic, not C (07 §8).
const STEP_LETTERS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
// `define-mode` counts each pitch by its place in the octave from C4, so octave 4 keeps the steps as they are (11 §5.5).
const MODE_OCTAVE = 4;

/** The name of a step as people read it, like `fa♯`. */
export function stepWord(step: number): string {
  return STEP_WORDS[step] ?? '';
}

function pitchBlock(step: number): NewBlock {
  return {
    name: 'music.pitch',
    slots: { pitch: { name: STEP_LETTERS[step] ?? 'C', octave: MODE_OCTAVE } },
  };
}

/** A `define-mode` block with one pitch for each step in the mode, so `set-key` can use the mode by its name. */
export function defineModeBlock(steps: ModeSteps, name: string): NewBlock {
  const pitches = steps.flatMap((isIn, step) => (isIn ? [pitchBlock(step)] : []));
  return { name: 'music.define-mode', slots: { name }, inside: { do: pitches } };
}
