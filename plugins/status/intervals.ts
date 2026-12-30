import { chordNoteSpellings, letterOf } from './chord-letters';
import type { SpelledPitch } from './chord-letters';
import type { FoundChord } from './chords';
import type { HarmonyKey } from './roman-numerals';

/** The interval from the lowest pitch to one above it. `name` is a key of the `intervals` words, like `minor3`. */
export type HeardInterval = {
  low: SpelledPitch;
  high: SpelledPitch;
  name: string;
  /** Whole octaves added to the named interval, like 1 for a tenth, which is a third and an octave. */
  octaves: number;
  semitones: number;
};

const SEMITONES_PER_OCTAVE = 12;
const LETTER_COUNT = 7;

// Each interval's names by the letters between its two notes: C to G♯ is an augmented fifth, C to A♭ a minor sixth.
const NAMES_BY_SEMITONES: readonly Readonly<Record<number, string>>[] = [
  { 0: 'unison' },
  { 1: 'minor2', 0: 'augmented1' },
  { 1: 'major2', 2: 'diminished3' },
  { 2: 'minor3', 1: 'augmented2' },
  { 2: 'major3', 3: 'diminished4' },
  { 3: 'perfect4', 2: 'augmented3' },
  { 3: 'augmented4', 4: 'diminished5' },
  { 4: 'perfect5', 5: 'diminished6' },
  { 5: 'minor6', 4: 'augmented5' },
  { 5: 'major6', 6: 'diminished7' },
  { 6: 'minor7', 5: 'augmented6' },
  { 6: 'major7', 0: 'diminished8' },
];
// The usual name of each size, for letters the table leaves out, like C to D♭♭.
const USUAL_NAMES = [
  'unison',
  'minor2',
  'major2',
  'minor3',
  'major3',
  'perfect4',
  'tritone',
  'perfect5',
  'minor6',
  'major6',
  'minor7',
  'major7',
];

function nameInterval(low: SpelledPitch, high: SpelledPitch, semitones: number): string {
  const letters = (letterOf(high.name) ?? 0) - (letterOf(low.name) ?? 0);
  const letterGap = (letters + LETTER_COUNT) % LETTER_COUNT;
  const size = semitones % SEMITONES_PER_OCTAVE;
  return NAMES_BY_SEMITONES[size]?.[letterGap] ?? USUAL_NAMES[size] ?? 'unison';
}

function intervalBetween(low: SpelledPitch, high: SpelledPitch, semitones: number): HeardInterval {
  const octaves = Math.floor(semitones / SEMITONES_PER_OCTAVE);
  // An octave has a name of its own, so C4 to C6 is an octave and one more.
  if (semitones % SEMITONES_PER_OCTAVE === 0) {
    return { low, high, name: 'octave', octaves: octaves - 1, semitones };
  }
  return { low, high, name: nameInterval(low, high, semitones), octaves, semitones };
}

/** The interval from the lowest pitch to each higher one, low to high. A chord's notes are spelled as its chord, the others by `spell`. */
export function listIntervals(
  semitones: readonly number[],
  chord: FoundChord | undefined,
  key: HarmonyKey,
  spell: (semitones: number) => SpelledPitch,
): HeardInterval[] {
  const pitches = [...new Set(semitones)].sort((low, high) => low - high);
  const [bass, ...upper] = pitches;
  if (bass === undefined) return [];
  const spellInChord = chord === undefined ? spell : chordNoteSpellings(chord, key);
  return upper.map((pitch) =>
    intervalBetween(spellInChord(bass), spellInChord(pitch), pitch - bass),
  );
}
