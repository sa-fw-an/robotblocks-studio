/** The note names a sample's pitch can be, as the sound service reads them: `C4`, `F#5`. */
export const NOTE_NAMES = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
] as const;

/** The octaves a sample's pitch can be in: the sound service reads one digit. */
export const OCTAVES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

const A4_HZ = 440;
const A4_KEY = 57;
const KEYS_PER_OCTAVE = 12;

/** The pitch in hertz of a note name and octave, in equal temperament: `A` 4 is 440 Hz. */
export function centerHz(noteName: string, octave: number): number {
  const key = octave * KEYS_PER_OCTAVE + NOTE_NAMES.findIndex((name) => name === noteName);
  return A4_HZ * 2 ** ((key - A4_KEY) / KEYS_PER_OCTAVE);
}
