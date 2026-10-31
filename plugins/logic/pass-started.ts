import type { BlockCtx } from '@rbs/plugin-api';

/** Says that a pass of this loop block begins, counting from 1, for the Live score's loop brackets (11 §5.1). */
export function sendPassStarted(ctx: BlockCtx, pass: number): void {
  ctx.send('logic.passStarted', { thread: ctx.thread.id, block: ctx.block, pass });
}
