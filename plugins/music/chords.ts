import type { BlockCtx, SlotDefinition } from '@rbs/plugin-api';

/** One note of a chord: scale steps above the root, then semitones above that, as in v3, and the letters those semitones span. */
export type ChordNote = { steps: number; semitones: number; letters: number };

function scalar(...steps: number[]): ChordNote[] {
  return steps.map((step) => ({ steps: step, semitones: 0, letters: 0 }));
}

// Each note as letters and semitones above the root, so a minor third above C is E♭ (2 letters, 3 semitones), not D♯.
function semitone(...notes: (readonly [number, number])[]): ChordNote[] {
  return notes.map(([letters, semitones]) => ({ steps: 0, semitones, letters }));
}

// The notes of each chord, used by `chord` and `arpeggio` (v3 musicutils-constants.js CHORDNAMES, musicutils-modecore.js CHORDVALUES).
// Scalar chords follow the key's scale; the others count semitones. The suspended chords are ours.
const CHORD_NOTES: Record<string, readonly ChordNote[]> = {
  'triad-root': scalar(0, 2, 4),
  'triad-first-inversion': scalar(2, 4, 7),
  'triad-second-inversion': scalar(-3, 0, 2),
  'seventh-root': scalar(0, 2, 4, 6),
  'seventh-first-inversion': scalar(2, 4, 6, 7),
  'seventh-second-inversion': scalar(-3, -1, 0, 2),
  'seventh-third-inversion': scalar(-1, 0, 2, 4),
  'ninth-root': scalar(0, 2, 4, 6, 8),
  'thirteenth-root': scalar(0, 2, 4, 6, 12),
  major: semitone([0, 0], [2, 4], [4, 7]),
  minor: semitone([0, 0], [2, 3], [4, 7]),
  augmented: semitone([0, 0], [2, 4], [4, 8]),
  diminished: semitone([0, 0], [2, 3], [4, 6]),
  'suspended-second': semitone([0, 0], [1, 2], [4, 7]),
  'suspended-fourth': semitone([0, 0], [3, 5], [4, 7]),
  'major-seventh': semitone([0, 0], [2, 4], [4, 7], [6, 11]),
  'minor-seventh': semitone([0, 0], [2, 3], [4, 7], [6, 10]),
  'dominant-seventh': semitone([0, 0], [2, 4], [4, 7], [6, 10]),
  'minor-major-seventh': semitone([0, 0], [2, 3], [4, 7], [6, 11]),
  'diminished-seventh': semitone([0, 0], [2, 3], [4, 6], [6, 9]),
  'half-diminished-seventh': semitone([0, 0], [2, 3], [4, 6], [6, 10]),
};

export const CHORD_SLOT = {
  type: 'dropdown',
  default: 'major',
  options: Object.keys(CHORD_NOTES),
} satisfies SlotDefinition;

// A plugged-in block can give any text, so the name is checked here (04 §6.1).
/** The notes of a chord, the root included where the chord has it. Stops the thread when the name isn't a chord. */
export function chordNotes(ctx: BlockCtx, name: string): readonly ChordNote[] {
  return CHORD_NOTES[name] ?? ctx.fail('notChoice', { value: name });
}
