import { fitViewBox } from '../turtle-path';
import type { PathLine } from '../turtle-path';

function lineClass(line: PathLine): string {
  return line.isPenDown ? 'live-score-path-line' : 'live-score-path-line is-pen-up';
}

// Stage y goes up and the screen's goes down, so each y is turned over, as the view box is.
function PathPolyline({ line }: { line: PathLine }) {
  const points = line.points.map((point) => `${String(point.x)},${String(-point.y)}`);
  return (
    <polyline
      className={lineClass(line)}
      points={points.join(' ')}
      vectorEffect="non-scaling-stroke"
    />
  );
}

/** A turtle's path in a small square, fitted to all its lines: pen-down lines solid, pen-up lines faint and dotted (11 §6.4). */
export function PathDrawing({ lines, size }: { lines: PathLine[]; size: number }) {
  return (
    <svg
      className="live-score-path"
      width={size}
      height={size}
      viewBox={fitViewBox(lines)}
      aria-hidden
    >
      {lines.map((line, index) => (
        <PathPolyline key={index} line={line} />
      ))}
    </svg>
  );
}
