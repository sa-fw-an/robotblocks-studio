/** A pitch as the `music.pitch` slot saves it, like `{ name: 'sol', octave: 4 }` (11 §9). */
export type Pitch = { name: string; octave: number };

// Equal temperament with A4 at 440 Hz, the music plugin's defaults (07 §8), as v3's frequencyToPitch uses.
const A4_HZ = 440;
const A4_SEMITONES_ABOVE_C0 = 57;
const SEMITONES_PER_OCTAVE = 12;
const CENTS_PER_SEMITONE = 100;
// The twelve steps of the octave, named in solfège like the app's default names, black keys as sharps.
const STEP_NAMES = ['do', 'do#', 're', 're#', 'mi', 'fa', 'fa#', 'sol', 'sol#', 'la', 'la#', 'ti'];
const NATURALS: Record<string, number> = {
  do: 0,
  re: 2,
  mi: 4,
  fa: 5,
  sol: 7,
  la: 9,
  ti: 11,
  c: 0,
  d: 2,
  e: 4,
  f: 5,
  g: 7,
  a: 9,
  b: 11,
};
// A plain name, then up to two sharps or two flats, like `sol`, `fa#`, `Bb` or `do♯♯`.
const PITCH_NAME = /^(do|re|mi|fa|sol|la|ti|[a-g])(#{0,2}|♯{0,2}|b{0,2}|♭{0,2})$/;

/** How many hertz a pitch sounds at, or undefined for a name that isn't a pitch. Solfège is fixed do, as in v3. */
export function hertzOfPitch(pitch: Pitch): number | undefined {
  const match = PITCH_NAME.exec(pitch.name.trim().toLowerCase());
  const natural = NATURALS[match?.[1] ?? ''];
  if (match === null || natural === undefined) return undefined;
  const signs = match[2] ?? '';
  const accidental = /[#♯]/.test(signs) ? signs.length : -signs.length;
  const semitones = pitch.octave * SEMITONES_PER_OCTAVE + natural + accidental;
  return A4_HZ * 2 ** ((semitones - A4_SEMITONES_ABOVE_C0) / SEMITONES_PER_OCTAVE);
}

/** The nearest pitch to a frequency, and how many cents (hundredths of a semitone) the frequency is above it. */
export function nearestPitch(hz: number): Pitch & { cents: number } {
  const exact = A4_SEMITONES_ABOVE_C0 + SEMITONES_PER_OCTAVE * Math.log2(hz / A4_HZ);
  const semitones = Math.round(exact);
  const step = ((semitones % SEMITONES_PER_OCTAVE) + SEMITONES_PER_OCTAVE) % SEMITONES_PER_OCTAVE;
  return {
    name: STEP_NAMES[step] ?? 'do',
    octave: Math.floor(semitones / SEMITONES_PER_OCTAVE),
    cents: Math.round((exact - semitones) * CENTS_PER_SEMITONE),
  };
}

/** The pitch as people read it, with ♯, like `fa♯ 4`. */
export function pitchLabel(pitch: Pitch): string {
  return `${pitch.name.replace(/#/g, '♯')} ${String(pitch.octave)}`;
}
