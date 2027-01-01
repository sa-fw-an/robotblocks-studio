import type { BarLine } from './bars';
import { midBarRoom } from './change-room';
import { HEAD_RADIUS_X } from './chord-places';
import type { CondensedGrandStaff } from './condensed-score';
import { beamCount } from './stem-lines';
import type { NeededRoom } from './timeline';
import type { PlannedNote } from './written-notes';
import type { WrittenStaffPlan } from './written-staff-plan';

/** How far a bar line stands before its note, clear of the note's accidental, in pixels. */
export const BAR_LINE_BEFORE_NOTE = 16;
/** How far apart a note's dots are, in pixels. */
export const DOT_GAP = 4;
/** How far right of its stem a flag reaches, in pixels. */
export const FLAG_LENGTH = 7;
// Room between a note and the bar line or the key signature after it.
const AFTER_NOTE = 4;
// Notes of two parts closer than this, in seconds, start together.
const SAME_MOMENT = 0.001;

/** A note or rest as drawn: its run time, and how far right of it its drawing reaches, in pixels. */
type DrawnNote = { at: number; right: number };

/** What is drawn before a note, like its bar line, and how far left of the note it starts, in pixels. */
type DrawnBefore = { at: number; left: number };

type StaffNotes = Pick<WrittenStaffPlan, 'notes' | 'beams'>;

function drawnNotes({ notes, beams }: StaffNotes, shifts?: Map<PlannedNote, number>): DrawnNote[] {
  const beamed = new Set(beams.flat());
  return notes.map((note) => {
    const { written, sounds } = note;
    // A whole-bar rest stands in the middle of its bar.
    const at = note.at + (written.isWholeBarRest === true ? note.seconds / 2 : 0);
    const hasFlag = beamCount(note) > 0 && !beamed.has(note);
    const head = (sounds[0]?.reach?.right ?? 0) + HEAD_RADIUS_X;
    const marks = Math.max(written.dots * DOT_GAP, hasFlag ? FLAG_LENGTH : 0);
    return { at, right: (shifts?.get(note) ?? 0) + head + marks };
  });
}

// The first bar has no line before it.
function barLinesBefore(barLines: readonly BarLine[]): DrawnBefore[] {
  return barLines.slice(1).map(({ at, room }) => ({ at, left: BAR_LINE_BEFORE_NOTE + room }));
}

function midBarChanges(notes: readonly PlannedNote[], hasKey: boolean): DrawnBefore[] {
  return notes.flatMap((note, index) => {
    const left = midBarRoom(notes, index, hasKey);
    return left === 0 ? [] : [{ at: note.at, left }];
  });
}

// Each bar line or change needs the stretch from the note before it to the note after it.
function roomsBetween(notes: readonly DrawnNote[], before: readonly DrawnBefore[]): NeededRoom[] {
  const inTime = notes.toSorted((first, second) => first.at - second.at);
  let index = 0;
  let last: DrawnNote | undefined;
  return before
    .toSorted((first, second) => first.at - second.at)
    .flatMap(({ at, left }) => {
      for (let note = inTime[index]; note !== undefined; note = inTime[index]) {
        if (note.at > at - SAME_MOMENT) break;
        const isTogether = last !== undefined && note.at - last.at < SAME_MOMENT;
        last = { at: note.at, right: Math.max(note.right, isTogether ? (last?.right ?? 0) : 0) };
        index += 1;
      }
      return last === undefined
        ? []
        : [{ from: last.at, to: at, pixels: last.right + AFTER_NOTE + left }];
    });
}

/** The room a staff's bar lines and its key and meter changes need between the notes around them. */
export function staffRooms(plan: WrittenStaffPlan, barLines: readonly BarLine[]): NeededRoom[] {
  const changes = midBarChanges(plan.notes, plan.kind === 'pitch');
  return roomsBetween(drawnNotes(plan), [...barLinesBefore(barLines), ...changes]);
}

/** The same for the condensed grand staff, where the notes of every voice stand between the bar lines. */
export function grandStaffRooms(
  grand: CondensedGrandStaff,
  barLines: readonly BarLine[],
): NeededRoom[] {
  const notes = grand.voices.flatMap((voice) => drawnNotes(voice, voice.shifted));
  const changes = midBarChanges(grand.firstNotes, true);
  return roomsBetween(notes, [...barLinesBefore(barLines), ...changes]);
}
