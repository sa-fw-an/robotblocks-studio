import type { BarLine } from './bars';
import type { TurtleMoved } from './read-messages';
import { pathLinesOf } from './turtle-path';
import type { PathLine } from './turtle-path';

/** One square of the path strip: its bar, the run time the bar starts (0 for the first bar), the room its bar line leaves for a change, the lines drawn before it, and its own lines. */
export type StripSquare = {
  bar: number;
  start: number;
  room: number;
  lines: PathLine[];
  newLines: PathLine[];
};

// A move at the moment a bar starts belongs to that bar, as the turtle clef draws it after the bar line.
function barOfMove(move: TurtleMoved, firstBar: number, barLines: readonly BarLine[]): number {
  let bar = firstBar;
  for (const line of barLines) {
    if (line.at <= move.at) bar = line.bar;
  }
  return bar;
}

/** Lays out a thread's path strip: one square per bar, each showing the drawing up to that bar's end, with that bar's own lines apart (11 §6.4). */
export function planPathStrip(
  moves: readonly TurtleMoved[],
  firstBar: number,
  barLines: readonly BarLine[],
): StripSquare[] {
  const bars = [{ at: 0, bar: firstBar, room: 0 }, ...barLines];
  const placed = moves.map((move) => ({ move, bar: barOfMove(move, firstBar, barLines) }));
  const movesWhere = (isIn: (moveBar: number) => boolean) =>
    placed.filter((place) => isIn(place.bar)).map((place) => place.move);
  return bars.map(({ at, bar, room }) => ({
    bar,
    start: at,
    room,
    lines: pathLinesOf(movesWhere((moveBar) => moveBar < bar)),
    newLines: pathLinesOf(movesWhere((moveBar) => moveBar === bar)),
  }));
}
