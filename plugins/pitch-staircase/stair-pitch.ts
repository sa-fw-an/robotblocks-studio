/** A pitch as the `music.pitch` slot saves it, like `{ name: 'sol', octave: 4 }` (11 §9). */
export type Pitch = { name: string; octave: number };

// Equal temperament with A4 at 440 Hz, as music.pitches previews (07 §8).
const A4_HZ = 440;
const A4_SEMITONES_ABOVE_C0 = 57;
const SEMITONES_PER_OCTAVE = 12;
const CENTS_PER_SEMITONE = 100;
// The twelve steps of the octave, named in solfège like the app's default names, black keys as sharps.
const STEP_NAMES = ['do', 'do#', 're', 're#', 'mi', 'fa', 'fa#', 'sol', 'sol#', 'la', 'la#', 'ti'];
/** The nearest pitch to a frequency, in semitones above C0, and how many cents (hundredths of a semitone) the frequency is above it. */
export function nearestSemitones(hz: number): { semitones: number; cents: number } {
  const exact = A4_SEMITONES_ABOVE_C0 + SEMITONES_PER_OCTAVE * Math.log2(hz / A4_HZ);
  const semitones = Math.round(exact);
  return { semitones, cents: Math.round((exact - semitones) * CENTS_PER_SEMITONE) };
}

/** The nearest pitch to a frequency, named in solfège, and how many cents the frequency is above it. */
export function nearestPitch(hz: number): Pitch & { cents: number } {
  const { semitones, cents } = nearestSemitones(hz);
  const step = ((semitones % SEMITONES_PER_OCTAVE) + SEMITONES_PER_OCTAVE) % SEMITONES_PER_OCTAVE;
  return {
    name: STEP_NAMES[step] ?? 'do',
    octave: Math.floor(semitones / SEMITONES_PER_OCTAVE),
    cents,
  };
}

/** The pitch as people read it, with ♯, like `fa♯ 4`. */
export function pitchLabel(pitch: Pitch): string {
  return `${pitch.name.replace(/#/g, '♯')} ${String(pitch.octave)}`;
}
