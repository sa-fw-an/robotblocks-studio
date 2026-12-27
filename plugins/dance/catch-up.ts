import type { BlockCtx, MayPause } from '@rbs/plugin-api';
import memory from './memory';

// One turn is not enough: a stack that ends one note of a tie, or starts another stack, plays its next note a turn later.
const TURNS = 2;

/** Lets every other thread play the notes that start at this moment first, so a Value hears them whatever the order of the stacks. */
export function* letOthersPlay(ctx: BlockCtx): MayPause<void> {
  const thread = ctx.memory(memory);
  // Once a moment, or a loop that never waits would never reach the engine's loop guard.
  if (thread.caughtUpAt === ctx.now()) return;
  thread.caughtUpAt = ctx.now();
  for (let turn = 0; turn < TURNS; turn++) yield* ctx.wait(0);
}
