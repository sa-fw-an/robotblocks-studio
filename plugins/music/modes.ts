import type { NamedMode } from './services';

// The semitone steps between the notes of each mode, from its tonic (v3 musicutils-constants.js PITCH_COLLECTIONS).
const MODE_STEPS: Record<string, readonly number[]> = {
  major: [2, 2, 1, 2, 2, 2, 1],
  'harmonic-major': [2, 2, 1, 2, 1, 3, 1],
  'natural-minor': [2, 1, 2, 2, 1, 2, 2],
  'harmonic-minor': [2, 1, 2, 2, 1, 3, 1],
  'melodic-minor': [2, 1, 2, 2, 2, 2, 1],
  dorian: [2, 1, 2, 2, 2, 1, 2],
  phrygian: [1, 2, 2, 2, 1, 2, 2],
  lydian: [2, 2, 2, 1, 2, 2, 1],
  mixolydian: [2, 2, 1, 2, 2, 1, 2],
  locrian: [1, 2, 2, 1, 2, 2, 2],
  arabic: [2, 2, 1, 1, 2, 2, 2],
  byzantine: [1, 3, 1, 2, 1, 3, 1],
  enigmatic: [1, 3, 2, 2, 2, 1, 1],
  hindu: [2, 2, 1, 2, 1, 2, 2],
  hungarian: [2, 1, 3, 1, 1, 3, 1],
  'romanian-minor': [2, 1, 3, 1, 2, 1, 2],
  'spanish-gypsy': [1, 3, 1, 2, 1, 2, 2],
  algerian: [2, 1, 2, 1, 1, 1, 3, 1],
  diminished: [2, 1, 2, 1, 2, 1, 2, 1],
  spanish: [1, 2, 1, 1, 1, 2, 2, 2],
  octatonic: [1, 2, 1, 2, 1, 2, 1, 2],
  // v3 has 1 1 1 2 2 1 2 2, a rotation of the dorian bebop scale; the bebop scale is the dominant one.
  bebop: [2, 2, 1, 2, 2, 1, 1, 1],
  'minor-blues': [3, 2, 1, 1, 3, 2],
  'major-blues': [2, 1, 1, 3, 2, 3],
  'whole-tone': [2, 2, 2, 2, 2, 2],
  'major-pentatonic': [2, 2, 3, 2, 3],
  'minor-pentatonic': [3, 2, 2, 3, 2],
  chinese: [4, 2, 1, 4, 1],
  egyptian: [2, 3, 2, 3, 2],
  hirajoshi: [1, 4, 1, 4, 2],
  in: [1, 4, 2, 1, 4],
  fibonacci: [1, 1, 2, 3, 5],
  'alt-pentatonic': [2, 3, 2, 2, 3],
  chromatic: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  // Until `define-mode` makes its own, custom is every semitone, as in v3.
  custom: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
};

// Other names for the same modes (v3 musicutils-constants.js PITCH_COLLECTION_ALIASES).
const MODE_ALIASES: Record<string, string> = {
  ionian: 'major',
  minor: 'natural-minor',
  aeolian: 'natural-minor',
  ethiopian: 'natural-minor',
  geez: 'natural-minor',
  'jazz-minor': 'melodic-minor',
  maqam: 'byzantine',
  minyo: 'minor-pentatonic',
};

// In the order of v3's mode picker (MODE_PIE_MENUS): 7 notes, then 8, 12, 6 and 5, then custom.
/** Every mode name a key can use. */
export const MODE_NAMES = [
  'major',
  'minor',
  'ionian',
  'dorian',
  'phrygian',
  'lydian',
  'mixolydian',
  'aeolian',
  'locrian',
  'harmonic-major',
  'natural-minor',
  'harmonic-minor',
  'melodic-minor',
  'jazz-minor',
  'arabic',
  'byzantine',
  'enigmatic',
  'ethiopian',
  'geez',
  'hindu',
  'hungarian',
  'maqam',
  'romanian-minor',
  'spanish-gypsy',
  'octatonic',
  'spanish',
  'bebop',
  'diminished',
  'algerian',
  'chromatic',
  'minor-blues',
  'major-blues',
  'whole-tone',
  'minor-pentatonic',
  'major-pentatonic',
  'alt-pentatonic',
  'chinese',
  'egyptian',
  'hirajoshi',
  'in',
  'minyo',
  'fibonacci',
  'custom',
];

function stepsOf(mode: string): readonly number[] {
  const steps = MODE_STEPS[MODE_ALIASES[mode] ?? mode];
  return steps ?? MODE_STEPS.major ?? [];
}

/** Semitones above the tonic of each note of a mode, like 0, 2, 4, 5, 7, 9, 11 for major. An unknown mode is major. */
export function modeOffsets(mode: string): number[] {
  const offsets = [0];
  for (const step of stepsOf(mode).slice(0, -1)) offsets.push((offsets.at(-1) ?? 0) + step);
  return offsets;
}

/** Every mode a key can use, in the order of v3's mode picker, with its semitones above the tonic: the `music.modes` service. */
export function listModes(): NamedMode[] {
  return MODE_NAMES.map((name) => ({ name, semitones: modeOffsets(name) }));
}
