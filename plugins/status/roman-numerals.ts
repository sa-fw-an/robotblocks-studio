import { pitchClass } from './chords';
import type { ChordQuality, FoundChord } from './chords';

/** The key a chord is heard in: its tonic as semitones above C0, and whether its mode has a minor third. */
export type HarmonyKey = { tonic: number; isMinor: boolean };

const MINOR_THIRD = 3;
const MAJOR_THIRD = 4;
const LEADING_NOTE = 11;

// The numeral for a root this many semitones above the tonic. A flat or sharp marks a root outside the key's scale,
// natural minor in a minor key.
const MAJOR_KEY_DEGREES = [
  'I',
  '♭II',
  'II',
  '♭III',
  'III',
  'IV',
  '♯IV',
  'V',
  '♭VI',
  'VI',
  '♭VII',
  'VII',
];
const MINOR_KEY_DEGREES = [
  'I',
  '♭II',
  'II',
  'III',
  '♯III',
  'IV',
  '♯IV',
  'V',
  'VI',
  '♯VI',
  'VII',
  '♯VII',
];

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

function degreeNumeral(degree: number, quality: ChordQuality, key: HarmonyKey): string {
  if (!key.isMinor) return MAJOR_KEY_DEGREES[degree] ?? '';
  // In minor the diminished chord on the raised seventh, the leading note, is written plain vii°, as harmonic minor gives it.
  if (degree === LEADING_NOTE && DIMINISHED_QUALITIES.includes(quality)) return 'VII';
  return MINOR_KEY_DEGREES[degree] ?? '';
}

/** A chord's Roman numeral in a key, with its quality and inversion: `V7` in C major, `iv` in A minor, `I6` with the third in the bass. */
export function romanNumeral(chord: FoundChord, key: HarmonyKey): string {
  const numeral = degreeNumeral(pitchClass(chord.root - key.tonic), chord.quality, key);
  const isSmall = SMALL_NUMERAL_QUALITIES.includes(chord.quality);
  const figures = chord.hasSeventh ? SEVENTH_FIGURES : TRIAD_FIGURES;
  const figure = figures[chord.inversion] ?? '';
  return (isSmall ? numeral.toLowerCase() : numeral) + QUALITY_MARKS[chord.quality] + figure;
}
