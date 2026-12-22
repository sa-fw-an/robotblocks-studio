import { chordInMode } from './chords';
import type { ChordName } from './chords';
import { countBars, fitBars } from './progression';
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

/** The famous progression's chords from the first beat on, in place of the chords there were, each on its step in the key's mode: V–vi in A minor is V–VI. Chords past the last beat are cut off, but kept. */
export function fillWith(progression: Progression, famous: FamousProgression): Progression {
  const beats = famous.chords.map((chord) => chordInMode(chord, progression.key.mode));
  const filled = { ...progression, beats, cutOff: [] };
  return fitBars(filled, countBars(progression), progression.beatsPerBar);
}
