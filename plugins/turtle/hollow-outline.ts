import type { StagePen, StagePoint } from '../stage/services';

/** How a turtle's lines look: its pen, and for a hollow line the width of the line it outlines. */
export type LineLook = { pen: StagePen; outlineWidth: number | null };

const HOLLOW_EDGE_SIZE = 1;

// A point one unit to the right of the way from `before` to `after`.
function rightSide(before: StagePoint, after: StagePoint): StagePoint {
  const dx = after.x - before.x;
  const dy = after.y - before.y;
  const length = Math.hypot(dx, dy);
  if (length === 0) return { x: 0, y: 0 };
  return { x: dy / length, y: -dx / length };
}

// The outline of a line this wide: down one side, back up the other, and closed.
function outlineOf(points: readonly StagePoint[], width: number): StagePoint[] {
  const half = width / 2;
  const rightEdge: StagePoint[] = [];
  const leftEdge: StagePoint[] = [];
  points.forEach((point, index) => {
    const before = points[index - 1] ?? point;
    const after = points[index + 1] ?? point;
    const side = rightSide(before, after);
    rightEdge.push({ x: point.x + side.x * half, y: point.y + side.y * half });
    leftEdge.push({ x: point.x - side.x * half, y: point.y - side.y * half });
  });
  return [...rightEdge, ...leftEdge.reverse(), ...rightEdge.slice(0, 1)];
}

/** Each line with the pen it is drawn with. A hollow line is the outline of the line, drawn with a thin pen. */
export function linesWithPens(lines: readonly StagePoint[][], look: LineLook) {
  const { pen, outlineWidth } = look;
  if (outlineWidth === null) return lines.map((points) => ({ points, pen }));
  const thinPen = { ...pen, size: HOLLOW_EDGE_SIZE };
  return lines.map((points) => ({ points: outlineOf(points, outlineWidth), pen: thinPen }));
}
