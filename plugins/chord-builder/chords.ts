/** The chords the tool places, by Roman numeral, in a major key. Big letters are major chords, small ones minor. */
export const CHORD_NAMES = ['I', 'ii', 'iii', 'IV', 'V', 'V7', 'vi', 'vii°'] as const;

export type ChordName = (typeof CHORD_NAMES)[number];

/** The major keys the tool offers, by music's key names, as `set-key` saves them. */
export const TONICS = ['C', 'C#', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

// The major scale, as semitones above the tonic.
const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11];
const SEMITONES_PER_OCTAVE = 12;
// A chord stacks thirds: each note is two scale steps above the last.
const STEPS_PER_THIRD = 2;

// Each chord's root as a scale step above the tonic, and how many notes it has.
// The qualities come from the scale itself: ii is minor and vii° diminished because of where they sit.
const CHORDS: Record<ChordName, { root: number; noteCount: number }> = {
  I: { root: 0, noteCount: 3 },
  ii: { root: 1, noteCount: 3 },
  iii: { root: 2, noteCount: 3 },
  IV: { root: 3, noteCount: 3 },
  V: { root: 4, noteCount: 3 },
  V7: { root: 4, noteCount: 4 },
  vi: { root: 5, noteCount: 3 },
  'vii°': { root: 6, noteCount: 3 },
};

// Steps past the seventh go on into the next octave: step 7 is the tonic an octave up.
function semitonesOfStep(step: number): number {
  const octaves = Math.floor(step / MAJOR_SCALE.length);
  const inOctave = MAJOR_SCALE[step % MAJOR_SCALE.length] ?? 0;
  return octaves * SEMITONES_PER_OCTAVE + inOctave;
}

/** The chord's notes as semitones above the tonic, root first, going up: V7 is 7, 11, 14 and 17. */
export function chordSemitones(name: ChordName): number[] {
  const { root, noteCount } = CHORDS[name];
  return Array.from({ length: noteCount }, (_unused, note) =>
    semitonesOfStep(root + note * STEPS_PER_THIRD),
  );
}

export function isChordName(value: unknown): value is ChordName {
  return CHORD_NAMES.some((name) => name === value);
}
