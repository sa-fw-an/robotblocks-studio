import type { BlockCtx, MayPause, Signal } from '@rbs/plugin-api';
import { runLoop, sendPassStarted } from './pass-started';
import { BREAK } from './signals';

// One screen frame of run time (06 §7.3).
export const FRAME_SECONDS = 1 / 60;

/** Runs pass number `pass` of an endless-style loop's mouth, and says it began. A pass that took no run time waits one frame, so each pass is seen on the stage (06 §12). */
export function* runPacedPass(ctx: BlockCtx, pass: number): MayPause<Signal | undefined> {
  sendPassStarted(ctx, pass);
  const passStart = ctx.now();
  const signal = yield* ctx.runMouth('do');
  if (signal === undefined && ctx.now() === passStart) yield* ctx.wait(FRAME_SECONDS);
  return signal;
}

function* testedPasses(ctx: BlockCtx, keepGoingWhen: boolean): MayPause<Signal | undefined> {
  let pass = 0;
  while ((yield* ctx.value('test')) === keepGoingWhen) {
    pass++;
    const signal = yield* runPacedPass(ctx, pass);
    if (signal === BREAK) return;
    if (signal !== undefined) return signal;
  }
}

/** Runs a `while` or `until` block: a paced pass each time its `test` slot gives `keepGoingWhen`, until a break, then says the loop ended. */
export function* runTestedLoop(
  ctx: BlockCtx,
  keepGoingWhen: boolean,
): MayPause<Signal | undefined> {
  return yield* runLoop(ctx, testedPasses(ctx, keepGoingWhen));
}
