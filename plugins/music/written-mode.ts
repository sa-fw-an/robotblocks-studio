import { edoStepsOf } from './edo-steps';
import { hasNamedSignature } from './key-spelling';
import type { DefinedMode } from './memory';

/** The mode as sheet music can read it: one of music's own by its name, and one `define-mode` made as `minor` or `major`, by its third. */
export function writtenMode(name: string, defined: DefinedMode | undefined): string {
  if (defined === undefined || hasNamedSignature(name)) return name;
  const { offsets, stepsPerOctave } = defined;
  // E♭ and E above C: 3 and 4 of 12 steps, 5 and 6 of 19.
  const minorThird = edoStepsOf({ base: 'E', accidental: -1 }, 0, stepsPerOctave);
  const majorThird = edoStepsOf({ base: 'E', accidental: 0 }, 0, stepsPerOctave);
  return offsets.includes(minorThird) && !offsets.includes(majorThird) ? 'minor' : 'major';
}
