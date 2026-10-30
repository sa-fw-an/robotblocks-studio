import type { Position } from '@rbs/plugin-api';
import type { ScreenBox } from './pickers/picker-place';

const PERCENT = 100;

function keepOnEdge(percent: number): number {
  return Math.min(PERCENT, Math.max(0, percent));
}

/** Where a popup grows from: the point that opened it, in percent of the popup's own box, kept inside the box (09 §8.3). */
export function growOrigin(trigger: Position, popup: ScreenBox): string {
  const x = keepOnEdge(((trigger.x - popup.left) / popup.width) * PERCENT);
  const y = keepOnEdge(((trigger.y - popup.top) / popup.height) * PERCENT);
  return `${x}% ${y}%`;
}
