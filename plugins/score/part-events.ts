import { addFractions, compareFractions, makeFraction, subtractFractions } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import { keySignature } from './key-signature';
import type { PlayedChange } from './played-changes';
import type { PlayedNote } from './played-notes';
import type { NoteSource, ScoreChange, ScoreKey, ScoreMeter } from './services';
import { isRest, tupletSize } from './tuplets';
import type { ScoreEvent } from './tuplets';

/** The key, meter and tempo a part has reached, so a change is written only when it changes something. */
export type PartState = { key: ScoreKey; meter: ScoreMeter; tempo: number };

/** True for the same beats of the same value. Fractions are kept in lowest terms, so the same value has the same top and bottom. */
export function isSameMeter(first: ScoreMeter, second: ScoreMeter): boolean {
  const { beatValue } = first;
  return (
    first.beatsPerBar === second.beatsPerBar &&
    beatValue.top === second.beatValue.top &&
    beatValue.bottom === second.beatValue.bottom
  );
}

function isSameKey(first: ScoreKey, second: ScoreKey): boolean {
  const { tonic } = first;
  return (
    first.mode === second.mode &&
    tonic.step === second.tonic.step &&
    tonic.alter === second.tonic.alter
  );
}

// Moves the state on, and gives back only what really changed, or nothing.
function writtenChange(state: PartState, played: PlayedChange): ScoreChange | undefined {
  const key =
    played.key === undefined ? undefined : keySignature(played.key.tonic, played.key.mode);
  const change: ScoreChange = {};
  if (key !== undefined && !isSameKey(key, state.key)) change.key = key;
  if (played.meter !== undefined && !isSameMeter(played.meter, state.meter)) {
    change.meter = played.meter;
  }
  if (played.tempo !== undefined && played.tempo !== state.tempo) change.tempo = played.tempo;
  Object.assign(state, change);
  return Object.keys(change).length === 0 ? undefined : change;
}

// Rests side by side are one silence, so a drum part writes a half rest, not two quarter rests.
// Only plain lengths join, so a tuplet's rest stays in its tuplet.
function addEvent(events: ScoreEvent[], event: ScoreEvent): void {
  const last = events.at(-1);
  const canJoin =
    last !== undefined &&
    isRest(last) &&
    isRest(event) &&
    event.change === undefined &&
    event.marks === undefined &&
    tupletSize(last.length) === 1 &&
    tupletSize(event.length) === 1;
  if (!canJoin) {
    events.push(event);
    return;
  }
  last.length = addFractions(last.length, event.length);
  if (last.source !== undefined && event.source !== undefined) {
    last.source = { ...last.source, seconds: last.source.seconds + event.source.seconds };
  }
}

// A silence between two notes the Live score heard lasts from the end of one to the start of the next.
function gapSource(before: PlayedNote | undefined, note: PlayedNote): NoteSource | undefined {
  if (note.source === undefined) return undefined;
  const from = before?.source === undefined ? 0 : before.source.at + before.source.seconds;
  return { at: from, seconds: note.source.at - from, block: '', pitchBlocks: [], drumBlocks: [] };
}

function gapRest(before: PlayedNote | undefined, note: PlayedNote, length: Fraction): ScoreEvent {
  const source = gapSource(before, note);
  return { pitches: [], drums: [], length, ...(source === undefined ? {} : { source }) };
}

function startsInside(note: PlayedNote, before: PlayedNote | undefined): boolean {
  if (before === undefined) return false;
  return compareFractions(note.start, addFractions(before.start, before.value)) < 0;
}

/** The notes one staff writes. A beat hook's action plays while its note sounds, so of two notes at once, one with no sound on this staff is left out, and what it changed goes to the other. */
export function notesOnStaff(
  notes: readonly PlayedNote[],
  isSounding: (note: PlayedNote) => boolean,
): PlayedNote[] {
  const kept: PlayedNote[] = [];
  for (const note of notes) {
    const before = kept.at(-1);
    if (before === undefined || !startsInside(note, before)) {
      kept.push(note);
    } else if (!isSounding(before)) {
      kept[kept.length - 1] = { ...note, change: { ...before.change, ...note.change } };
    } else if (isSounding(note)) {
      kept.push(note);
    }
  }
  return kept;
}

/** A part's notes and rests, in the order played: a gap before a note is a rest, and each change goes on the next note. `content` says what each note sounds, in the key it is in. */
export function eventsOf(
  notes: readonly PlayedNote[],
  start: PartState,
  content: (note: PlayedNote, index: number, key: ScoreKey) => Omit<ScoreEvent, 'change'>,
): ScoreEvent[] {
  const events: ScoreEvent[] = [];
  const state = { ...start };
  let position: Fraction = makeFraction(0, 1);
  notes.forEach((note, index) => {
    if (compareFractions(position, note.start) < 0) {
      addEvent(events, gapRest(notes[index - 1], note, subtractFractions(note.start, position)));
    }
    // The first note's change is the part's start, written in its head.
    const change =
      index === 0 || note.change === undefined ? undefined : writtenChange(state, note.change);
    const event = content(note, index, state.key);
    addEvent(events, change === undefined ? event : { ...event, change });
    position = addFractions(note.start, note.value);
  });
  return events;
}
