import type { StagePoint } from '../stage/services';

// A point one unit to the right of the way from `before` to `after`.
function rightSide(before: StagePoint, after: StagePoint): StagePoint {
  const dx = after.x - before.x;
  const dy = after.y - before.y;
  const length = Math.hypot(dx, dy);
  if (length === 0) return { x: 0, y: 0 };
  return { x: dy / length, y: -dx / length };
}

/** The outline of a line this wide: down one side, back up the other, and closed (v3's hollow line). */
export function outlineOf(points: readonly StagePoint[], width: number): StagePoint[] {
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
