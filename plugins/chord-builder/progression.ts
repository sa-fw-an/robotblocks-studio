import { isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { chordInMode, isChordOf } from './chords';
import type { ChordName } from './chords';
import { isKey } from './keys';
import type { Key } from './keys';

/** Each beat's chord, bar after bar, or undefined for an empty beat. */
export type Beats = (ChordName | undefined)[];

/** What the tool holds: the key, and each beat's chord by its numeral in that key's mode. */
export type Progression = { key: Key; beats: Beats };

export const BEATS_PER_BAR = 4;

export function emptyBeats(barCount: number): Beats {
  return Array.from({ length: barCount * BEATS_PER_BAR }, () => undefined);
}

/** Puts the chord on this beat, or empties the beat when it already holds that chord. */
export function placeChord(beats: Beats, beat: number, chord: ChordName): Beats {
  return beats.map((held, place) => {
    if (place !== beat) return held;
    return held === chord ? undefined : chord;
  });
}

/** The beats made to fill this many bars: empty beats added at the end, or the last beats cut off. */
export function fitBeats(beats: Beats, barCount: number): Beats {
  return emptyBeats(barCount).map((_empty, beat) => beats[beat]);
}

/** The progression in another key. Each chord stays on its step: IV in a major key becomes iv in a minor one. */
export function changeKey(progression: Progression, key: Key): Progression {
  const beats = progression.beats.map((chord) =>
    chord === undefined ? undefined : chordInMode(chord, key.mode),
  );
  return { key, beats };
}

/** The progression as plain data this browser keeps, an empty beat as ''. */
export function progressionToSave({ key, beats }: Progression): PlainValue {
  return { tonic: key.tonic, mode: key.mode, beats: beats.map((chord) => chord ?? '') };
}

// Kept data comes from an older visit and may be anything, so each part is checked.
/** The progression this browser kept, or undefined when there is none or it isn't one. */
export function readSavedProgression(saved: PlainValue | undefined): Progression | undefined {
  if (!isPlainObject(saved)) return undefined;
  const { tonic, mode, beats } = saved;
  if (typeof tonic !== 'string' || (mode !== 'major' && mode !== 'minor')) return undefined;
  if (!isKey(tonic, mode) || !Array.isArray(beats)) return undefined;
  const isBeat = (beat: PlainValue) => beat === '' || isChordOf(mode, beat);
  if (!beats.every(isBeat)) return undefined;
  const kept = beats.map((beat) => (isChordOf(mode, beat) ? beat : undefined));
  return { key: { tonic, mode }, beats: kept };
}
