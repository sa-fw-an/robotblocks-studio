import { chordInMode } from './chords';
import type { ChordName } from './chords';
import { emptyBeats } from './progression';
import type { Progression } from './progression';

/** A well-known progression: its name, which is its text key, and its chords by their numerals in a major key. */
export type FamousProgression = { name: string; chords: readonly ChordName[] };

/** The progressions the tool can fill the beats with, one chord a beat. */
export const FAMOUS_PROGRESSIONS: readonly FamousProgression[] = [
  { name: 'pop', chords: ['I', 'V', 'vi', 'IV'] },
  { name: 'twoFiveOne', chords: ['ii', 'V', 'I'] },
  { name: 'fifties', chords: ['I', 'vi', 'IV', 'V'] },
  { name: 'blues', chords: ['I', 'IV', 'I', 'V'] },
  { name: 'canon', chords: ['I', 'V', 'vi', 'iii', 'IV', 'I', 'IV', 'V'] },
  { name: 'modal', chords: ['i', 'IV', 'i'] },
];

/** The progression with its beats emptied, then filled from the first with the famous progression's chords, each on its step in the key's mode: V–vi in A minor is V–VI. Chords past the last beat are left out. */
export function fillWith(progression: Progression, famous: FamousProgression): Progression {
  const barCount = progression.beats.length / progression.beatsPerBar;
  const beats = emptyBeats(barCount, progression.beatsPerBar).map((_empty, beat) => {
    const chord = famous.chords[beat];
    return chord === undefined ? undefined : chordInMode(chord, progression.key.mode);
  });
  return { ...progression, beats };
}
