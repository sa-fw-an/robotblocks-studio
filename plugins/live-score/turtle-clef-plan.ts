import type { TurtleMoved } from './read-messages';
import { timeX } from './timeline';
import type { Timeline } from './timeline';

/** The turtle clef's five lines, top to bottom: one kind of move per line. */
export const CLEF_LINES = ['forward', 'back', 'left', 'right', 'set'] as const;

/** One move on the turtle clef: its line (0 is the top line), where it is drawn, and whether it is a small grace move. */
export type PlannedMove = { move: TurtleMoved; line: number; x: number; isGrace: boolean };

// Each grace move takes this much room either side, all just before their moment. A set move's
// big head (radius 10, drawn at 0.6) needs more, so two never touch.
const GRACE_HALF_ROOM = 6;
const SET_GRACE_HALF_ROOM = 8;
// A small lead-in after the clef: grace moves at the very start begin here, never under the
// name column.
const LEAD_IN = 12;

// An arc goes on the line of the way it turns: a positive angle turns right, as `right` does.
// A bezier goes to a place, like set x/y, so it is on the set line.
function lineOf(move: TurtleMoved): number {
  if (move.kind === 'setHeading' || move.kind === 'setXY' || move.kind === 'bezier') {
    return CLEF_LINES.indexOf('set');
  }
  if (move.kind === 'arc') return CLEF_LINES.indexOf((move.angle ?? 0) < 0 ? 'left' : 'right');
  return CLEF_LINES.indexOf(move.kind);
}

// Moves arrive in the order they ran, so the moves of one moment are next to each other.
function groupByMoment(moves: readonly TurtleMoved[]): TurtleMoved[][] {
  const groups: TurtleMoved[][] = [];
  for (const move of moves) {
    const group = groups.at(-1);
    if (group?.[0]?.at === move.at) group.push(move);
    else groups.push([move]);
  }
  return groups;
}

function halfRoom(move: TurtleMoved): number {
  return lineOf(move) === CLEF_LINES.indexOf('set') ? SET_GRACE_HALF_ROOM : GRACE_HALF_ROOM;
}

// Each grace move sits one half room after the one before ends; the group ends a half room
// before its moment, but never starts before the lead-in.
function graceXs(group: readonly TurtleMoved[], timeline: Timeline): number[] {
  const offsets: number[] = [];
  let offset = 0;
  group.forEach((move, index) => {
    const before = group[index - 1];
    if (before !== undefined) offset += halfRoom(before) + halfRoom(move);
    offsets.push(offset);
  });
  const last = group.at(-1);
  const end = offset + (last === undefined ? 0 : 2 * halfRoom(last));
  const first = Math.max(timeX(timeline, group[0]?.at ?? 0) - end, LEAD_IN);
  return offsets.map((place) => first + place);
}

/** Lays out a thread's moves on the turtle clef. A move alone at its moment sits at that moment; several at one moment are grace moves bunched just before it, in the order they ran. */
export function planTurtleClef(moves: readonly TurtleMoved[], timeline: Timeline): PlannedMove[] {
  return groupByMoment(moves).flatMap((group) => {
    const isGrace = group.length > 1;
    const xs = graceXs(group, timeline);
    return group.map((move, index) => ({
      move,
      line: lineOf(move),
      x: isGrace ? (xs[index] ?? 0) : timeX(timeline, move.at),
      isGrace,
    }));
  });
}
