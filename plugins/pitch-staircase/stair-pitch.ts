// Equal temperament with A4 at 440 Hz, as music.pitches previews (07 §8).
const A4_HZ = 440;
const A4_SEMITONES_ABOVE_C0 = 57;
const SEMITONES_PER_OCTAVE = 12;
const CENTS_PER_SEMITONE = 100;

/** The nearest pitch to a frequency, in semitones above C0, and how many cents (hundredths of a semitone) the frequency is above it. */
export function nearestSemitones(hz: number): { semitones: number; cents: number } {
  const exact = A4_SEMITONES_ABOVE_C0 + SEMITONES_PER_OCTAVE * Math.log2(hz / A4_HZ);
  const semitones = Math.round(exact);
  return { semitones, cents: Math.round((exact - semitones) * CENTS_PER_SEMITONE) };
}
