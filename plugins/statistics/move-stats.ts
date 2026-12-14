import { isPlainObject } from '@rbs/plugin-api';
import type { PlainObject, PlainValue, SentMessage } from '@rbs/plugin-api';

/** How far the turtles went in one run, in steps: every move, and only the moves with the pen down. */
export type MoveStats = { stepsMoved: number; stepsDrawn: number };

const DEGREES_IN_HALF_TURN = 180;

function numberIn(data: PlainValue | undefined, field: string): number {
  const value = isPlainObject(data) ? data[field] : undefined;
  return typeof value === 'number' ? value : 0;
}

// An arc goes round part of a circle, so its length is that part of the circle, not the straight line across.
// A bezier says how long its curve was.
function stepsOf(data: PlainObject): number {
  if (data.kind === 'bezier') return numberIn(data, 'length');
  if (data.kind === 'arc') {
    const angle = Math.abs(numberIn(data, 'angle'));
    return (angle / DEGREES_IN_HALF_TURN) * Math.PI * Math.abs(numberIn(data, 'radius'));
  }
  const across = numberIn(data.to, 'x') - numberIn(data.from, 'x');
  const up = numberIn(data.to, 'y') - numberIn(data.from, 'y');
  return Math.hypot(across, up);
}

/** Adds up every `turtle.moved` message of a run. Turns move no steps; `set x/y` counts the jump. */
export function readMoveStats(messages: readonly SentMessage[]): MoveStats {
  const stats: MoveStats = { stepsMoved: 0, stepsDrawn: 0 };
  for (const message of messages) {
    if (message.name !== 'turtle.moved' || !isPlainObject(message.data)) continue;
    const steps = stepsOf(message.data);
    stats.stepsMoved += steps;
    if (message.data.isPenDown === true) stats.stepsDrawn += steps;
  }
  return stats;
}
