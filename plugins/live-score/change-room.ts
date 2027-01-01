import type { ScoreChange, ScoreKey } from '../score/services';
import { keyChangeSigns } from './key-signature-signs';
import type { BarLine } from './bars';
import { signRoom } from './chord-places';
import type { PlannedNote } from './written-notes';

/** How wide one sign of a key signature is drawn, in pixels. */
export const SIGN_WIDTH = 8;
/** The gap between a key signature and the time signature after it, in pixels. */
export const TIME_GAP = 6;
/** How wide a time signature is drawn, in pixels. */
export const TIME_WIDTH = 12;
// Room between a change and the accidental of the note after it.
const AFTER_CHANGE = 8;
/** How far before its note a change in the middle of a bar ends, just clear of the note's accidental, in pixels. */
export const BEFORE_NOTE = 14;

// The key's signs on one staff (when `hasKey`), then the time signature.
function changeWidth(change: ScoreChange, fromKey: ScoreKey, hasKey: boolean): number {
  const key = hasKey ? change.key : undefined;
  const signs = key === undefined ? 0 : keyChangeSigns(fromKey, key, 'treble').length;
  if (change.meter === undefined) return signs * SIGN_WIDTH;
  return signs * SIGN_WIDTH + (signs > 0 ? TIME_GAP : 0) + TIME_WIDTH;
}

/** The room a key or meter change at the start of this note's bar takes after its bar line, in pixels; 0 for any other note. `hasKey` is false for a staff that writes no key, like a drum staff. */
export function changeRoom(notes: readonly PlannedNote[], index: number, hasKey: boolean): number {
  const note = notes[index];
  const change = note?.written.change;
  if (note === undefined || change === undefined || note.place.top !== 0) return 0;
  const width = changeWidth(change, notes[index - 1]?.key ?? note.key, hasKey);
  return width === 0 ? 0 : width + AFTER_CHANGE;
}

/** How far left of its note a key change in the middle of a bar starts, in pixels; 0 for a note with no such change. */
export function midBarRoom(notes: readonly PlannedNote[], index: number, hasKey: boolean): number {
  const note = notes[index];
  const change = note?.written.change;
  if (note === undefined || change === undefined || note.place.top === 0) return 0;
  const width = changeWidth(change, notes[index - 1]?.key ?? note.key, hasKey);
  return width === 0 ? 0 : width + BEFORE_NOTE + signRoom(note.sounds);
}

/** Bar lines moved left to clear the accidentals of the chords after them; `notes` are all the notes on the staff. */
export function clearSigns(barLines: readonly BarLine[], notes: readonly PlannedNote[]): BarLine[] {
  const rooms = new Map<number, number>();
  for (const { at, sounds } of notes) rooms.set(at, Math.max(rooms.get(at) ?? 0, signRoom(sounds)));
  return barLines.map((line) => ({ ...line, room: line.room + (rooms.get(line.at) ?? 0) }));
}
