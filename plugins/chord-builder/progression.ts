import { isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { chordInMode, isChordOf, isMode } from './chords';
import type { ChordName } from './chords';
import { isKey } from './keys';
import type { Key } from './keys';

/** Each beat's chord, bar after bar, or undefined for an empty beat. */
export type Beats = (ChordName | undefined)[];

/** What the tool holds: the key, how many beats make a bar, and each beat's chord by its numeral in that key's mode. */
export type Progression = { key: Key; beatsPerBar: number; beats: Beats };

/** The beats a bar can have, as the beats list offers them. */
export const BEAT_CHOICES: readonly number[] = [2, 3, 4, 6];
export const FIRST_BEATS_PER_BAR = 4;

export function emptyBeats(barCount: number, beatsPerBar: number): Beats {
  return Array.from({ length: barCount * beatsPerBar }, () => undefined);
}

/** Puts the chord on this beat, or empties the beat when it already holds that chord. */
export function placeChord(beats: Beats, beat: number, chord: ChordName): Beats {
  return beats.map((held, place) => {
    if (place !== beat) return held;
    return held === chord ? undefined : chord;
  });
}

/** The beats made to fill this many bars: empty beats added at the end, or the last beats cut off. */
export function fitBeats(beats: Beats, barCount: number, beatsPerBar: number): Beats {
  return emptyBeats(barCount, beatsPerBar).map((_empty, beat) => beats[beat]);
}

/** The progression with this many beats a bar and as many bars as before. The chords keep their order, so the last ones may be cut off. */
export function changeBeatsPerBar(progression: Progression, beatsPerBar: number): Progression {
  const barCount = progression.beats.length / progression.beatsPerBar;
  return { ...progression, beatsPerBar, beats: fitBeats(progression.beats, barCount, beatsPerBar) };
}

/** The progression in another key. Each chord stays on its step: IV in a major key becomes iv in a minor one. */
export function changeKey(progression: Progression, key: Key): Progression {
  const beats = progression.beats.map((chord) =>
    chord === undefined ? undefined : chordInMode(chord, key.mode),
  );
  return { ...progression, key, beats };
}

/** The progression as plain data kept for its tool block, an empty beat as ''. */
export function progressionToSave({ key, beatsPerBar, beats }: Progression): PlainValue {
  const kept = beats.map((chord) => chord ?? '');
  return { tonic: key.tonic, mode: key.mode, beatsPerBar, beats: kept };
}

// Kept before there was a choice, a progression has 4 beats a bar.
function readBeatsPerBar(saved: PlainValue | undefined): number {
  return BEAT_CHOICES.find((choice) => choice === saved) ?? FIRST_BEATS_PER_BAR;
}

// Kept data comes from an older visit and may be anything, so each part is checked.
/** The progression kept for its tool block, or undefined when there is none or it isn't one. */
export function readSavedProgression(saved: PlainValue | undefined): Progression | undefined {
  if (!isPlainObject(saved)) return undefined;
  const { tonic, mode, beats } = saved;
  if (typeof tonic !== 'string' || !isMode(mode)) return undefined;
  if (!isKey(tonic, mode) || !Array.isArray(beats)) return undefined;
  const isBeat = (beat: PlainValue) => beat === '' || isChordOf(mode, beat);
  if (!beats.every(isBeat)) return undefined;
  const kept = beats.map((beat) => (isChordOf(mode, beat) ? beat : undefined));
  return { key: { tonic, mode }, beatsPerBar: readBeatsPerBar(saved.beatsPerBar), beats: kept };
}
