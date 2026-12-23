import type { BarLine } from './bars';
import type { TurtleMoved } from './read-messages';
import { addToPath, fitViewBox, growArea, NO_AREA, NO_PATH, pathLinesOf } from './turtle-path';
import type { PathText } from './turtle-path';

/** One square of the path strip: its bar, the run time the bar starts (0 for the first bar), the room its bar line leaves for a change, the path drawn before it, its own path, and the view box that fits both. */
export type StripSquare = {
  bar: number;
  start: number;
  room: number;
  path: PathText;
  newPath: PathText;
  viewBox: string;
};

// A move at the moment a bar starts belongs to that bar, as the turtle clef draws it after the bar line.
function barOfMove(move: TurtleMoved, firstBar: number, barLines: readonly BarLine[]): number {
  let bar = firstBar;
  for (const line of barLines) {
    if (line.at <= move.at) bar = line.bar;
  }
  return bar;
}

/** Lays out a thread's path strip: one square per bar, each showing the drawing up to that bar's end, with that bar's own lines apart. */
export function planPathStrip(
  moves: readonly TurtleMoved[],
  firstBar: number,
  barLines: readonly BarLine[],
): StripSquare[] {
  const bars = [{ at: 0, bar: firstBar, room: 0 }, ...barLines];
  const placed = moves.map((move) => ({ move, bar: barOfMove(move, firstBar, barLines) }));
  // Each square goes on from the one before, so a long drawing is not built again for every bar.
  let path = NO_PATH;
  let area = NO_AREA;
  return bars.map(({ at, bar, room }) => {
    const own = placed.filter((place) => place.bar === bar).map((place) => place.move);
    const newLines = pathLinesOf(own);
    area = growArea(area, newLines);
    const newPath = addToPath(NO_PATH, newLines);
    const square = { bar, start: at, room, path, newPath, viewBox: fitViewBox(area) };
    path = addToPath(path, newLines);
    return square;
  });
}
