/** The kinds of chord the Harmony row can name: four triads and five seventh chords. */
export type ChordQuality =
  | 'major'
  | 'minor'
  | 'diminished'
  | 'augmented'
  | 'dominant-7th'
  | 'major-7th'
  | 'minor-7th'
  | 'half-diminished-7th'
  | 'diminished-7th';

/** A chord found in the sounding pitches: its root and bass as semitones above C0, and how its bass makes it an inversion (0 is root position). */
export type FoundChord = {
  root: number;
  bass: number;
  quality: ChordQuality;
  inversion: number;
  hasSeventh: boolean;
};

const SEMITONES_PER_OCTAVE = 12;

// The semitones above the root of each chord note: root, third, fifth, then seventh.
const CHORD_STEPS: { quality: ChordQuality; steps: readonly number[] }[] = [
  { quality: 'major', steps: [0, 4, 7] },
  { quality: 'minor', steps: [0, 3, 7] },
  { quality: 'diminished', steps: [0, 3, 6] },
  { quality: 'augmented', steps: [0, 4, 8] },
  { quality: 'dominant-7th', steps: [0, 4, 7, 10] },
  { quality: 'major-7th', steps: [0, 4, 7, 11] },
  { quality: 'minor-7th', steps: [0, 3, 7, 10] },
  { quality: 'half-diminished-7th', steps: [0, 3, 6, 10] },
  { quality: 'diminished-7th', steps: [0, 3, 6, 9] },
];

// What a chord's letter name adds after its root, like `m` in `Am` or `7` in `G7`.
const SYMBOL_ENDINGS: Record<ChordQuality, string> = {
  major: '',
  minor: 'm',
  diminished: '°',
  augmented: '+',
  'dominant-7th': '7',
  'major-7th': 'maj7',
  'minor-7th': 'm7',
  'half-diminished-7th': 'ø7',
  'diminished-7th': '°7',
};

// Above the bass a fourth is a dissonance; between two upper voices it is a consonance.
const CONSONANT_ABOVE_BASS = [0, 3, 4, 7, 8, 9];
const CONSONANT_BETWEEN_UPPER_VOICES = [0, 3, 4, 5, 7, 8, 9];

/** Where a pitch sits in its octave, from 0 (a C) to 11 (a B), for any whole number of semitones. */
export function pitchClass(semitones: number): number {
  return ((semitones % SEMITONES_PER_OCTAVE) + SEMITONES_PER_OCTAVE) % SEMITONES_PER_OCTAVE;
}

function lowToHigh(semitones: readonly number[]): number[] {
  return [...semitones].sort((low, high) => low - high);
}

function stepsAbove(root: number, classes: ReadonlySet<number>): number[] {
  return lowToHigh([...classes].map((pitch) => pitchClass(pitch - root)));
}

function sameSteps(found: readonly number[], steps: readonly number[]): boolean {
  return found.length === steps.length && found.every((step, index) => step === steps[index]);
}

// A diminished seventh sounds the same built on any of its notes, so it takes its root on the key's leading note when it has it.
function rootOf(
  pitches: readonly number[],
  quality: ChordQuality,
  leadingNote: number,
  found: number,
) {
  if (quality !== 'diminished-7th') return found;
  return pitches.find((pitch) => pitchClass(pitch) === leadingNote) ?? found;
}

/** The chord these pitches (semitones above C0) make, with any doubling, or undefined for fewer than 3 pitch classes or no chord.
 * `leadingNote` is the pitch class a semitone below the key's tonic. */
export function findChord(
  semitones: readonly number[],
  leadingNote: number,
): FoundChord | undefined {
  const pitches = lowToHigh(semitones);
  const bass = pitches[0];
  const classes = new Set(pitches.map(pitchClass));
  if (bass === undefined || classes.size < 3) return undefined;
  // Trying the bass first names a chord as written in root position when any root fits, like an augmented triad.
  for (const candidate of pitches) {
    const found = stepsAbove(candidate, classes);
    const chord = CHORD_STEPS.find(({ steps }) => sameSteps(found, steps));
    if (chord === undefined) continue;
    const root = rootOf(pitches, chord.quality, leadingNote, candidate);
    const inversion = chord.steps.indexOf(pitchClass(bass - root));
    return { root, bass, quality: chord.quality, inversion, hasSeventh: chord.steps.length === 4 };
  }
  return undefined;
}

/** Which note of a chord a pitch is: 0 the root, 1 the third, 2 the fifth, 3 the seventh. */
export function chordNoteOf(chord: FoundChord, semitones: number): number {
  const steps = CHORD_STEPS.find(({ quality }) => quality === chord.quality)?.steps ?? [];
  return steps.indexOf(pitchClass(semitones - chord.root));
}

/** A chord's letter name from the words for its root and bass, like `G7`, or `C/E` for an inversion. */
export function chordSymbol(chord: FoundChord, rootWords: string, bassWords: string): string {
  const name = rootWords + SYMBOL_ENDINGS[chord.quality];
  return chord.inversion === 0 ? name : `${name}/${bassWords}`;
}

/** Whether these pitches sound at rest: every interval above the bass, and between the voices above it, is consonant. */
export function isConsonant(semitones: readonly number[], chord: FoundChord | undefined): boolean {
  // In semitones an augmented fifth sounds as a minor sixth, so the augmented triad is known by its chord.
  if (chord?.quality === 'augmented') return false;
  const [bass, ...upper] = lowToHigh(semitones);
  if (bass === undefined) return true;
  const isBassConsonant = upper.every((pitch) =>
    CONSONANT_ABOVE_BASS.includes(pitchClass(pitch - bass)),
  );
  const isUpperConsonant = upper.every((low, index) =>
    upper
      .slice(index + 1)
      .every((high) => CONSONANT_BETWEEN_UPPER_VOICES.includes(pitchClass(high - low))),
  );
  return isBassConsonant && isUpperConsonant;
}
