import type { BlockCtx } from '@rbs/plugin-api';

/** Runs asin or acos, which only take a number from −1 to 1, and fails kindly for any other. */
export function angleFromRatio(
  ctx: BlockCtx,
  ratio: number,
  findAngle: (ratio: number) => number,
): number {
  if (ratio < -1 || ratio > 1) return ctx.fail('notFromMinusOneToOne', { value: ratio });
  return findAngle(ratio);
}
