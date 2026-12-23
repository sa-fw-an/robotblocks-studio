import { NOTES_PER_OCTAVE } from './pitch-names';
import { SEMITONES_PER_OCTAVE } from './scales';

// Interval names by semitones, then by letter steps.
// Fixed English words, the same in every language, so a program that compares them acts the same everywhere.
const NAMES_BY_SEMITONES: Record<number, Record<number, string>> = {
  0: { 0: 'Perfect unison', 1: 'Diminished second' },
  1: { 1: 'Minor second', 0: 'Augmented unison' },
  2: { 1: 'Major second', 2: 'Diminished third' },
  3: { 2: 'Minor third', 1: 'Augmented second' },
  4: { 2: 'Major third', 3: 'Diminished fourth' },
  5: { 3: 'Perfect fourth', 2: 'Augmented third' },
  6: { 4: 'Diminished fifth', 3: 'Augmented fourth' },
  7: { 4: 'Perfect fifth', 5: 'Diminished sixth' },
  8: { 5: 'Minor sixth', 4: 'Augmented fifth' },
  9: { 5: 'Major sixth', 6: 'Diminished seventh' },
  10: { 6: 'Minor seventh', 5: 'Augmented sixth' },
  11: { 6: 'Major seventh', 0: 'Diminished octave' },
  12: { 0: 'Perfect octave', 6: 'Augmented seventh' },
  13: { 1: 'Minor ninth', 0: 'Augmented octave' },
  14: { 1: 'Major ninth', 2: 'Diminished tenth' },
  15: { 2: 'Minor tenth', 1: 'Augmented ninth' },
  16: { 2: 'Major tenth', 3: 'Diminished eleventh' },
  17: { 3: 'Perfect eleventh', 2: 'Augmented tenth' },
  18: { 4: 'Diminished twelfth', 3: 'Augmented eleventh' },
  19: { 4: 'Perfect twelfth', 5: 'Diminished thirteenth' },
  20: { 5: 'Minor thirteenth', 4: 'Augmented fifth, plus an octave' },
  21: { 5: 'Major thirteenth', 6: 'Diminished seventh, plus an octave' },
};
const LARGEST_NAMED = 21;
const DIMINISHED_OCTAVE = 11;
const COUNT_WORDS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];

function countWord(octaves: number): string {
  return COUNT_WORDS[octaves - 1] ?? String(octaves);
}

function octaveWord(octaves: number): string {
  return octaves > 1 ? 'octaves' : 'octave';
}

function withCapital(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// Whole octaves say "Perfect octave below" or "Two perfect octaves above".
function perfectOctaves(octaves: number, isBelow: boolean): string {
  const word = octaveWord(octaves);
  if (isBelow)
    return withCapital(`${octaves > 1 ? `${countWord(octaves)} ` : ''}perfect ${word} below`);
  return withCapital(`${countWord(octaves)} perfect ${word} above`);
}

// Past a thirteenth, the interval is named within one octave plus the octaves.
function nameOfSize(size: number, letterGap: number, octaves: number): string {
  if (size <= LARGEST_NAMED)
    return NAMES_BY_SEMITONES[size]?.[letterGap] ?? `${String(size)} steps`;
  let within = size;
  while (within > SEMITONES_PER_OCTAVE) within -= SEMITONES_PER_OCTAVE;
  const name = NAMES_BY_SEMITONES[within]?.[letterGap] ?? `${String(within)} steps`;
  // A diminished octave is one of the octaves already.
  const isOctave = letterGap === 0 && within === DIMINISHED_OCTAVE;
  const added = isOctave ? octaves - 1 : octaves;
  return `${name}, plus ${countWord(added)} ${octaveWord(added)}`;
}

/** Names an interval in words, like `Perfect fifth` or `Major third below`. */
export function intervalInWords(letterSteps: number, semitones: number): string {
  const letterGap = Math.abs(letterSteps) % NOTES_PER_OCTAVE;
  const octaves = Math.floor(Math.abs(letterSteps) / NOTES_PER_OCTAVE);
  const isBelow = semitones < 0;
  const size = Math.abs(semitones);
  const isWholeOctaves = letterGap === 0 && size % SEMITONES_PER_OCTAVE === 0 && size > 0;
  if (isWholeOctaves && (isBelow || octaves > 1)) return perfectOctaves(octaves, isBelow);
  const name = nameOfSize(size, letterGap, octaves);
  return isBelow ? `${name} below` : name;
}
