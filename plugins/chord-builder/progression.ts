import { isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { chordInMode, isChordOf, isMode } from './chords';
import type { ChordName } from './chords';
import { isKey } from './keys';
import type { Key } from './keys';

/** Each beat's chord, bar after bar, or undefined for an empty beat. */
export type Beats = (ChordName | undefined)[];

/** What the tool holds: the key, how many beats make a bar, each beat's chord by its numeral in that key's mode, and the beats past the last bar, kept but not shown. */
export type Progression = { key: Key; beatsPerBar: number; beats: Beats; cutOff: Beats };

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

/** The progression in this many bars. The chords keep their order: those past the last beat are kept in `cutOff`, and come back when there is room. */
export function fitBars(
  progression: Progression,
  barCount: number,
  beatsPerBar: number,
): Progression {
  const all = [...progression.beats, ...progression.cutOff];
  const beats = emptyBeats(barCount, beatsPerBar).map((_empty, beat) => all[beat]);
  return { ...progression, beatsPerBar, beats, cutOff: all.slice(beats.length) };
}

/** How many bars the beats fill. */
export function countBars({ beats, beatsPerBar }: Progression): number {
  return beats.length / beatsPerBar;
}

/** How many of these beats hold a chord. */
export function countChords(beats: Beats): number {
  return beats.filter((chord) => chord !== undefined).length;
}

/** The progression in another key. Each chord stays on its step: IV in a major key becomes iv in a minor one. */
export function changeKey(progression: Progression, key: Key): Progression {
  const move = (chord: ChordName | undefined) =>
    chord === undefined ? undefined : chordInMode(chord, key.mode);
  return {
    ...progression,
    key,
    beats: progression.beats.map(move),
    cutOff: progression.cutOff.map(move),
  };
}

/** The progression as plain data kept for its tool block, an empty beat as '' and the cut off beats after the rest, with the ids of the blocks made from it. */
export function progressionToSave(
  { key, beatsPerBar, beats, cutOff }: Progression,
  made: PlainValue,
): PlainValue {
  const kept = [...beats, ...cutOff].map((chord) => chord ?? '');
  return { tonic: key.tonic, mode: key.mode, beatsPerBar, beats: kept, made };
}

/** The ids of the blocks the tool made, as kept: the `tools` service checks them. */
export function madeBlocksOf(kept: PlainValue | undefined): PlainValue {
  return (isPlainObject(kept) ? kept.made : undefined) ?? [];
}

// A progression kept with no beats a bar has 4.
function readBeatsPerBar(saved: PlainValue | undefined): number {
  return BEAT_CHOICES.find((choice) => choice === saved) ?? FIRST_BEATS_PER_BAR;
}

// Kept data comes from an older visit and may be anything, so each part is checked.
/** The progression kept for its tool block with all its beats, or undefined when there is none or it isn't one. */
export function readSavedProgression(saved: PlainValue | undefined): Progression | undefined {
  if (!isPlainObject(saved)) return undefined;
  const { tonic, mode, beats } = saved;
  if (typeof tonic !== 'string' || !isMode(mode)) return undefined;
  if (!isKey(tonic, mode) || !Array.isArray(beats)) return undefined;
  const isBeat = (beat: PlainValue) => beat === '' || isChordOf(mode, beat);
  if (!beats.every(isBeat)) return undefined;
  const kept = beats.map((beat) => (isChordOf(mode, beat) ? beat : undefined));
  const beatsPerBar = readBeatsPerBar(saved.beatsPerBar);
  return { key: { tonic, mode }, beatsPerBar, beats: kept, cutOff: [] };
}
