import { isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { TONICS, isChordName } from './chords';
import type { ChordName } from './chords';

/** Each beat's chord, bar after bar, or undefined for an empty beat. */
export type Beats = (ChordName | undefined)[];

/** What the tool holds: the key's tonic, like `G`, and each beat's chord. */
export type Progression = { tonic: string; beats: Beats };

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

/** The progression as plain data this browser keeps, an empty beat as ''. */
export function progressionToSave(progression: Progression): PlainValue {
  return { tonic: progression.tonic, beats: progression.beats.map((chord) => chord ?? '') };
}

// Kept data comes from an older visit and may be anything, so each part is checked.
/** The progression this browser kept, or undefined when there is none or it isn't one. */
export function readSavedProgression(saved: PlainValue | undefined): Progression | undefined {
  if (!isPlainObject(saved)) return undefined;
  const { tonic, beats } = saved;
  if (typeof tonic !== 'string' || !TONICS.includes(tonic) || !Array.isArray(beats)) {
    return undefined;
  }
  const isBeat = (beat: PlainValue) => beat === '' || isChordName(beat);
  if (!beats.every(isBeat)) return undefined;
  return { tonic, beats: beats.map((beat) => (isChordName(beat) ? beat : undefined)) };
}
