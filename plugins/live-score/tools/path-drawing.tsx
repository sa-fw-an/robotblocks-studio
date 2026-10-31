import { fitViewBox } from '../turtle-path';
import type { PathLine } from '../turtle-path';

type PathDrawingProps = {
  // The lines drawn before, in the text colour.
  lines: PathLine[];
  // The newest lines, in the accent colour.
  newLines: PathLine[];
  size: number;
};

function lineClass(line: PathLine, isNew: boolean): string {
  const newClass = isNew ? ' is-new' : '';
  const penClass = line.isPenDown ? '' : ' is-pen-up';
  return `live-score-path-line${newClass}${penClass}`;
}

// Stage y goes up and the screen's goes down, so each y is turned over, as the view box is.
function PathPolyline({ line, isNew }: { line: PathLine; isNew: boolean }) {
  const points = line.points.map((point) => `${String(point.x)},${String(-point.y)}`);
  return (
    <polyline
      className={lineClass(line, isNew)}
      points={points.join(' ')}
      vectorEffect="non-scaling-stroke"
    />
  );
}

/** A turtle's path in a small square, fitted to all its lines: pen-down lines solid, pen-up lines faint and dotted (11 §6.4). */
export function PathDrawing({ lines, newLines, size }: PathDrawingProps) {
  return (
    <svg
      className="live-score-path"
      width={size}
      height={size}
      viewBox={fitViewBox([...lines, ...newLines])}
      aria-hidden
    >
      {lines.map((line, index) => (
        <PathPolyline key={index} line={line} isNew={false} />
      ))}
      {newLines.map((line, index) => (
        <PathPolyline key={`new ${String(index)}`} line={line} isNew />
      ))}
    </svg>
  );
}
