import type { Position } from '@rbs/plugin-api';
import type { StackLayout } from './layout-types';

const MERGE_GAP = 80;

/** Where a merged project's blocks start: right of every stack now, level with the highest one (05 §11). */
export function findMergeSpot(layouts: readonly StackLayout[]): Position {
  if (layouts.length === 0) return { x: 0, y: 0 };
  const rightEdge = Math.max(...layouts.map((layout) => layout.x + layout.width));
  const top = Math.min(...layouts.map((layout) => layout.y));
  return { x: rightEdge + MERGE_GAP, y: top };
}
