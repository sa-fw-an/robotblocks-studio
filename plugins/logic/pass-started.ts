import type { BlockCtx, MayPause, Signal } from '@rbs/plugin-api';

/** Says that a pass of this loop block begins, counting from 1, for the Live score's loop brackets (11 §5.1). */
export function sendPassStarted(ctx: BlockCtx, pass: number): void {
  ctx.send('logic.passStarted', { thread: ctx.thread.id, block: ctx.block, pass });
}

/** Runs a loop block's passes, then says the loop ended, so the Live score knows which notes played inside it, even through an action called there (11 §5.1). */
export function* runLoop(
  ctx: BlockCtx,
  passes: MayPause<Signal | undefined>,
): MayPause<Signal | undefined> {
  const signal = yield* passes;
  ctx.send('logic.loopEnded', { thread: ctx.thread.id, block: ctx.block });
  return signal;
}
