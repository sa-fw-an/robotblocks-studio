import type { StripSquare } from '../path-strip-plan';
import { PathDrawing } from './path-drawing';

// Each square sits just after its bar line, and shrinks to fit a short bar.
const SQUARE_SIZE = 32;
const SMALLEST_SQUARE = 12;
const SQUARE_GAP = 4;
const STRIP_HEIGHT = SQUARE_SIZE + 2 * SQUARE_GAP;

type LineX = (line: { at: number; room: number }) => number;

// `lineX` is where the staff above draws a bar line.
type PathStripProps = { squares: StripSquare[]; lineX: LineX; width: number };

// The first bar has no bar line: its square starts at the timeline's start.
function squareLeft(square: StripSquare, index: number, lineX: LineX): number {
  return index === 0 ? SQUARE_GAP : lineX({ at: square.start, room: square.room }) + SQUARE_GAP;
}

function squareSize(left: number, nextLeft: number | undefined): number {
  if (nextLeft === undefined) return SQUARE_SIZE;
  const room = nextLeft - left - SQUARE_GAP;
  return Math.max(SMALLEST_SQUARE, Math.min(SQUARE_SIZE, room));
}

/** The path strip above a turtle clef: one small square per bar, showing the drawing up to that bar's end, its own lines in the accent colour. */
export function PathStrip({ squares, lineX, width }: PathStripProps) {
  const lefts = squares.map((square, index) => squareLeft(square, index, lineX));
  return (
    <div className="live-score-path-strip" style={{ width, height: STRIP_HEIGHT }} aria-hidden>
      {squares.map((square, index) => {
        const left = lefts[index] ?? 0;
        return (
          <div
            key={square.bar}
            className="live-score-path-square"
            data-path-bar={square.bar}
            style={{ left, top: SQUARE_GAP }}
          >
            <PathDrawing
              path={square.path}
              newPath={square.newPath}
              viewBox={square.viewBox}
              size={squareSize(left, lefts[index + 1])}
            />
          </div>
        );
      })}
    </div>
  );
}
