import type { StagePoint } from '../stage/services';

function distance(from: StagePoint, to: StagePoint): number {
  return Math.hypot(to.x - from.x, to.y - from.y);
}

function between(from: StagePoint, to: StagePoint, share: number): StagePoint {
  return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share };
}

// How far along the path each point is, from 0 at its first point.
function distancesAlong(points: readonly StagePoint[]): number[] {
  let along = 0;
  return points.map((point, index) => {
    const before = points[index - 1];
    if (before !== undefined) along += distance(before, point);
    return along;
  });
}

/** The point this far along a path, as a share of its whole length: 0 is its start, 1 its end. */
export function pointAlong(points: readonly StagePoint[], share: number): StagePoint {
  const distances = distancesAlong(points);
  let wanted = (distances.at(-1) ?? 0) * share;
  let before = points[0] ?? { x: 0, y: 0 };
  for (const point of points.slice(1)) {
    const length = distance(before, point);
    if (length > 0 && wanted <= length) return between(before, point, wanted / length);
    wanted -= length;
    before = point;
  }
  return before;
}

/** The part of a path between two shares of its length, like 0.25 to 0.5 for its second quarter. */
export function partOf(points: readonly StagePoint[], from: number, to: number): StagePoint[] {
  const distances = distancesAlong(points);
  const total = distances.at(-1) ?? 0;
  const inside = points.filter((_point, index) => {
    const along = distances[index] ?? 0;
    return along > total * from && along < total * to;
  });
  return [pointAlong(points, from), ...inside, pointAlong(points, to)];
}
