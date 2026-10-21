import type { Position } from '@rbs/plugin-api';

const NEW_STACK_GAP = 100; // not final: room between a repaired stack and the one above it (05 §6)

// Without block sizes, "free space" is simply below the lowest stack.
export function findFreeSpace(stackYs: readonly number[]): Position {
  if (stackYs.length === 0) return { x: 0, y: 0 };
  const lowestY = stackYs.reduce((lowest, y) => Math.max(lowest, y));
  return { x: 0, y: lowestY + NEW_STACK_GAP };
}
