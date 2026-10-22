import type { BlockCtx, SlotDefinition } from '@rbs/plugin-api';

// Semitones above the root of each other note of the chord, used by `chord` and `arpeggio` (11 §5.5).
const CHORD_SEMITONES: Record<string, readonly number[]> = {
  major: [4, 7],
  minor: [3, 7],
  augmented: [4, 8],
  diminished: [3, 6],
  'suspended-second': [2, 7],
  'suspended-fourth': [5, 7],
  'major-seventh': [4, 7, 11],
  'minor-seventh': [3, 7, 10],
  'dominant-seventh': [4, 7, 10],
  'diminished-seventh': [3, 6, 9],
};

export const CHORD_SLOT = {
  type: 'dropdown',
  default: 'major',
  options: Object.keys(CHORD_SEMITONES),
} satisfies SlotDefinition;

// A plugged-in block can give any text, so the name is checked here (04 §6.1).
/** The semitones above the root of a chord's other notes. Stops the thread when the name isn't a chord. */
export function chordSemitones(ctx: BlockCtx, name: string): readonly number[] {
  return CHORD_SEMITONES[name] ?? ctx.fail('notChoice', { value: name });
}
