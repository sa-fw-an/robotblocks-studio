import type { MusicThreadMemory } from './memory';
import { SEMITONES_PER_OCTAVE } from './scales';

/** How many semitones the pitch Holders and `set-octave` around this point raise every written pitch, for tools
 * that write a pitch to sound at a height. Null when they don't move every pitch by the same semitones. */
export function pitchShiftOf(thread: MusicThreadMemory): number | null {
  // A ratio or harmonic moves by hertz, not whole semitones.
  if (thread.ratio !== 1 || thread.harmonic !== 0) return null;
  let semitones = thread.octaveShift * SEMITONES_PER_OCTAVE;
  for (const change of thread.pitchChanges) {
    // An invert mirrors, scale steps follow the scale, and a set sign depends on the pitch's own sign.
    if (change.kind !== 'semitones' && change.kind !== 'accidental') return null;
    // Part of a semitone moves by hertz too.
    if (!Number.isInteger(change.semitones)) return null;
    semitones += change.semitones;
  }
  return semitones;
}
