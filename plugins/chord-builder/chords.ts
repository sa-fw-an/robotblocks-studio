/** A key's mode: the tool works in major and minor keys. */
export type Mode = 'major' | 'minor';

/** A chord's Roman numeral, like `IV` or `ii°`. Big letters are major chords, small ones minor, ° diminished. */
export type ChordName = string;

/** One note of a chord: its scale step above the tonic, which gives its letter, and its semitones above the tonic. */
export type ChordNote = { step: number; semitones: number };

// Each scale as semitones above the tonic. Harmonic minor raises the seventh, the leading tone.
const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11];
const NATURAL_MINOR_SCALE = [0, 2, 3, 5, 7, 8, 10];
const HARMONIC_MINOR_SCALE = [0, 2, 3, 5, 7, 8, 11];
const SEMITONES_PER_OCTAVE = 12;
const STEPS_PER_OCTAVE = 7;
// A chord stacks thirds: each note is two scale steps above the last.
const STEPS_PER_THIRD = 2;

// A chord: its scale, its root as a scale step above the tonic, and how many notes it has.
// The scale decides each chord's kind: ii is minor and vii° diminished because of where they sit.
type Chord = { name: ChordName; scale: readonly number[]; root: number; noteCount: number };

function triad(name: ChordName, scale: readonly number[], root: number): Chord {
  return { name, scale, root, noteCount: 3 };
}

// In minor, V, V7 and vii° use the raised leading tone, so V is major and leads home to i.
const CHORDS: Record<Mode, readonly Chord[]> = {
  major: [
    triad('I', MAJOR_SCALE, 0),
    triad('ii', MAJOR_SCALE, 1),
    triad('iii', MAJOR_SCALE, 2),
    triad('IV', MAJOR_SCALE, 3),
    triad('V', MAJOR_SCALE, 4),
    { name: 'V7', scale: MAJOR_SCALE, root: 4, noteCount: 4 },
    triad('vi', MAJOR_SCALE, 5),
    triad('vii°', MAJOR_SCALE, 6),
  ],
  minor: [
    triad('i', NATURAL_MINOR_SCALE, 0),
    triad('ii°', NATURAL_MINOR_SCALE, 1),
    triad('III', NATURAL_MINOR_SCALE, 2),
    triad('iv', NATURAL_MINOR_SCALE, 3),
    triad('v', NATURAL_MINOR_SCALE, 4),
    triad('V', HARMONIC_MINOR_SCALE, 4),
    { name: 'V7', scale: HARMONIC_MINOR_SCALE, root: 4, noteCount: 4 },
    triad('VI', NATURAL_MINOR_SCALE, 5),
    triad('VII', NATURAL_MINOR_SCALE, 6),
    triad('vii°', HARMONIC_MINOR_SCALE, 6),
  ],
};

// Steps past the seventh go on into the next octave: step 7 is the tonic an octave up.
function semitonesOfStep(scale: readonly number[], step: number): number {
  const octaves = Math.floor(step / STEPS_PER_OCTAVE);
  return octaves * SEMITONES_PER_OCTAVE + (scale[step % STEPS_PER_OCTAVE] ?? 0);
}

/** The Roman numerals of a mode's chords, in the order the tool shows them. */
export function chordNames(mode: Mode): ChordName[] {
  return CHORDS[mode].map((chord) => chord.name);
}

export function isChordOf(mode: Mode, value: unknown): value is ChordName {
  return CHORDS[mode].some((chord) => chord.name === value);
}

/** The chord's notes, root first, going up: V7 in major is 7, 11, 14 and 17 semitones above the tonic. */
export function chordNotes(mode: Mode, name: ChordName): ChordNote[] {
  const chord = CHORDS[mode].find((known) => known.name === name);
  if (chord === undefined) return [];
  return Array.from({ length: chord.noteCount }, (_unused, note) => {
    const step = chord.root + note * STEPS_PER_THIRD;
    return { step, semitones: semitonesOfStep(chord.scale, step) };
  });
}

/** The chord with this name in the other mode, else the one on the same step with as many notes: I in minor is i. */
export function chordInMode(name: ChordName, mode: Mode): ChordName {
  if (isChordOf(mode, name)) return name;
  const from = [...CHORDS.major, ...CHORDS.minor].find((chord) => chord.name === name);
  const sameStep = CHORDS[mode].find(
    (chord) => chord.root === from?.root && chord.noteCount === from.noteCount,
  );
  return sameStep?.name ?? name;
}
