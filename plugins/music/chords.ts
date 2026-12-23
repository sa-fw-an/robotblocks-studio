import type { BlockCtx, SlotDefinition } from '@rbs/plugin-api';
import musicMemory from './memory';
import { SEMITONES_PER_OCTAVE, withinOctave } from './scales';

/** One note of a chord: scale steps above the root, then semitones above that and the letters those semitones span. A rest is a silent turn in an arpeggio. */
export type ChordNote = { steps: number; semitones: number; letters: number; isRest?: true };

/** What a `rest` adds to a chord: nothing in `chord`, and a silent turn in `arpeggio`. */
export const CHORD_REST: ChordNote = { steps: 0, semitones: 0, letters: 0, isRest: true };

// How many letters each interval of 0 to 11 semitones spans in a chord: 3 is a minor third, 6 a diminished fifth.
const INTERVAL_LETTERS = [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6];
const LETTERS_PER_OCTAVE = 7;

/** The letters a number of semitones spans, so 3 above C is written E♭, not D♯. */
export function lettersOf(semitones: number): number {
  const octaves = Math.floor(semitones / SEMITONES_PER_OCTAVE);
  return octaves * LETTERS_PER_OCTAVE + (INTERVAL_LETTERS[withinOctave(semitones)] ?? 0);
}

function scalar(...steps: number[]): ChordNote[] {
  return steps.map((step) => ({ steps: step, semitones: 0, letters: 0 }));
}

// Each note as letters and semitones above the root, so a minor third above C is E♭ (2 letters, 3 semitones), not D♯.
function semitone(...notes: (readonly [number, number])[]): ChordNote[] {
  return notes.map(([letters, semitones]) => ({ steps: 0, semitones, letters }));
}

// Scale steps follow the key; the others count semitones. The suspended chords are ours.
// `chord` always plays the root as written, so an inversion puts its lowest notes below the root.
const CHORD_NOTES: Record<string, readonly ChordNote[]> = {
  'triad-root': scalar(0, 2, 4),
  'triad-first-inversion': scalar(-5, -3, 0),
  'triad-second-inversion': scalar(-3, 0, 2),
  'seventh-root': scalar(0, 2, 4, 6),
  'seventh-first-inversion': scalar(-5, -3, -1, 0),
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

// The name `define-chord` starts with. Any other name a project gives its chords comes from a plugged text.
const CUSTOM_CHORD = 'custom';

export const CHORD_SLOT = {
  type: 'dropdown',
  default: 'major',
  options: [...Object.keys(CHORD_NOTES), CUSTOM_CHORD],
} satisfies SlotDefinition;

// A plugged-in block can give any text, so the name is checked here.
/** The notes of a chord, the root included where the chord has it: one from `define-chord`, else a ready-made one. Stops the thread when there is no such chord. */
export function chordNotes(ctx: BlockCtx, name: string): readonly ChordNote[] {
  const { chords } = ctx.memory(musicMemory);
  if (Object.hasOwn(chords, name)) return chords[name] ?? [];
  return CHORD_NOTES[name] ?? ctx.fail('noChord', { name });
}
