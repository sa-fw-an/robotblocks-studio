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

/** How far the cents slider tunes a sample, as v3's Sampler slider goes. */
export const LOWEST_CENTS = -50;
export const HIGHEST_CENTS = 50;

const A4_HZ = 440;
const A4_KEY = 57;
const KEYS_PER_OCTAVE = 12;
const CENTS_PER_KEY = 100;

/** The pitch in hertz of a note name and octave, in equal temperament: `A` 4 is 440 Hz. */
export function centerHz(noteName: string, octave: number): number {
  const key = octave * KEYS_PER_OCTAVE + NOTE_NAMES.findIndex((name) => name === noteName);
  return A4_HZ * 2 ** ((key - A4_KEY) / KEYS_PER_OCTAVE);
}

/** How many cents `hz` is above `targetHz`; below it gives a negative number. */
export function centsAbove(hz: number, targetHz: number): number {
  return KEYS_PER_OCTAVE * CENTS_PER_KEY * Math.log2(hz / targetHz);
}

/** The note name and octave nearest to a pitch in hertz, in equal temperament. */
export function nearestNote(hz: number): { pitch: string; octave: number } {
  const key = Math.round(A4_KEY + KEYS_PER_OCTAVE * Math.log2(hz / A4_HZ));
  const octave = Math.floor(key / KEYS_PER_OCTAVE);
  const pitch = NOTE_NAMES[key - octave * KEYS_PER_OCTAVE] ?? 'C';
  return { pitch, octave };
}
