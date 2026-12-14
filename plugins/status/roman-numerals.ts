import { pitchClass } from './chords';
import type { ChordQuality, FoundChord } from './chords';

/** The key a chord is heard in: its tonic as semitones above C0, its tonic's letter (0 for C to 6 for B), and whether its mode has a minor third. */
export type HarmonyKey = { tonic: number; tonicLetter: number; isMinor: boolean };

/** The scale step (0 for the tonic to 6) a chord's root is named after, and the semitones it is raised (more than 0) or lowered (less than 0) from that step of the key's scale. */
export type RootStep = { step: number; alteration: number };

const MINOR_THIRD = 3;
const MAJOR_THIRD = 4;

const SEVENTH_STEP = 6;
const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
// The scale step, 0 for the tonic to 6, that a root this many semitones above the tonic is named after.
const STEP_OF_DEGREE = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6];
// The semitones above the tonic of each step of the key's scale: major, or natural minor in a minor key.
const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11];
const NATURAL_MINOR_SCALE = [0, 2, 3, 5, 7, 8, 10];

const SMALL_NUMERAL_QUALITIES: ChordQuality[] = [
  'minor',
  'diminished',
  'minor-7th',
  'half-diminished-7th',
  'diminished-7th',
];

// What a numeral adds after it for its kind of chord, like `°` in `vii°`.
const QUALITY_MARKS: Record<ChordQuality, string> = {
  major: '',
  minor: '',
  diminished: '°',
  augmented: '+',
  'dominant-7th': '',
  'major-7th': 'maj',
  'minor-7th': '',
  'half-diminished-7th': 'ø',
  'diminished-7th': '°',
};

// The figured bass of each inversion: root position, then the third, fifth and seventh in the bass.
const TRIAD_FIGURES = ['', '6', '64'];
const SEVENTH_FIGURES = ['7', '65', '43', '42'];

const DIMINISHED_QUALITIES: ChordQuality[] = [
  'diminished',
  'half-diminished-7th',
  'diminished-7th',
];

/** Whether a mode, by the semitones above its tonic of each of its notes, has a minor third and no major third. */
export function isMinorMode(semitones: readonly number[]): boolean {
  const classes = semitones.map(pitchClass);
  return classes.includes(MINOR_THIRD) && !classes.includes(MAJOR_THIRD);
}

/** The pitch class of the key's leading note, a semitone below its tonic, where a diminished seventh takes its root. */
export function leadingNoteOf(key: HarmonyKey): number {
  return pitchClass(key.tonic - 1);
}

/** The scale step a chord's root is named after in a key, like step 6 lowered by 1 for B♭ in C major. */
export function rootStepOf(chord: FoundChord, key: HarmonyKey): RootStep {
  const degree = pitchClass(chord.root - key.tonic);
  const step = STEP_OF_DEGREE[degree] ?? 0;
  const scale = key.isMinor ? NATURAL_MINOR_SCALE : MAJOR_SCALE;
  return { step, alteration: degree - (scale[step] ?? 0) };
}

function degreeNumeral(chord: FoundChord, key: HarmonyKey): string {
  const { step, alteration } = rootStepOf(chord, key);
  const numeral = NUMERALS[step] ?? '';
  // In minor the diminished chord on the raised seventh, the leading note, is written plain vii°, as harmonic minor gives it.
  const isLeadingNoteChord =
    key.isMinor && step === SEVENTH_STEP && DIMINISHED_QUALITIES.includes(chord.quality);
  if (alteration === 0 || isLeadingNoteChord) return numeral;
  return (alteration > 0 ? '♯' : '♭') + numeral;
}

/** A chord's Roman numeral in a key, with its quality and inversion: `V7` in C major, `iv` in A minor, `I6` with the third in the bass. */
export function romanNumeral(chord: FoundChord, key: HarmonyKey): string {
  const numeral = degreeNumeral(chord, key);
  const isSmall = SMALL_NUMERAL_QUALITIES.includes(chord.quality);
  const figures = chord.hasSeventh ? SEVENTH_FIGURES : TRIAD_FIGURES;
  const figure = figures[chord.inversion] ?? '';
  return (isSmall ? numeral.toLowerCase() : numeral) + QUALITY_MARKS[chord.quality] + figure;
}
