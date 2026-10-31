import type { TurtleMoved } from './read-messages';
import { timeX } from './timeline';

/** The turtle clef's five lines, top to bottom: one kind of move per line (11 §6.4). */
export const CLEF_LINES = ['forward', 'back', 'left', 'right', 'set'] as const;

/** One move on the turtle clef: its line (0 is the top line), where it is drawn, and whether it is a small grace move. */
export type PlannedMove = { move: TurtleMoved; line: number; x: number; isGrace: boolean };

// Grace moves sit this far apart, all just before their moment.
const GRACE_GAP = 12;
// A small lead-in after the clef: grace moves at the very start begin here, never under the
// name column (11 §6.4).
const LEAD_IN = 12;

// An arc goes on the line of the way it turns: a positive angle turns right, as `right` does.
function lineOf(move: TurtleMoved): number {
  if (move.kind === 'setHeading' || move.kind === 'setXY') return CLEF_LINES.indexOf('set');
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

// Where a moment's first grace move goes: far enough before it for the whole group, but never
// before the lead-in.
function firstGraceX(group: readonly TurtleMoved[]): number {
  const at = group[0]?.at ?? 0;
  return Math.max(timeX(at) - group.length * GRACE_GAP, LEAD_IN);
}

/** Lays out a thread's moves on the turtle clef. A move alone at its moment sits at that moment; several at one moment are grace moves bunched just before it, in the order they ran. */
export function planTurtleClef(moves: readonly TurtleMoved[]): PlannedMove[] {
  return groupByMoment(moves).flatMap((group) => {
    const isGrace = group.length > 1;
    return group.map((move, index) => ({
      move,
      line: lineOf(move),
      x: isGrace ? firstGraceX(group) + index * GRACE_GAP : timeX(move.at),
      isGrace,
    }));
  });
}
