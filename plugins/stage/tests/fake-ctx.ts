import { makeCtxStandIns } from '@rbs/kernel';
import type { AnySlotValues, BlockCtx, BlockDefinition, PlainObject } from '@rbs/plugin-api';

/** What `ctx.fail` throws in a test, so the test can check the code. */
export class FakeFailure extends Error {
  constructor(
    readonly code: string,
    readonly params: PlainObject | undefined,
  ) {
    super(`ctx.fail('${code}')`);
  }
}

/** A ctx for one thread at this run time, whose only service is the stage service given. */
export function makeFakeCtx(stage: object, now: number): BlockCtx {
  return {
    ...makeCtxStandIns(),
    now: () => now,
    thread: { id: 1, name: 'Stack 1', stack: 'b1', home: 'b1' },
    block: 'block1',
    // The test hands in the real stage service, so it has the type each block asks for.
    service: () => stage as never,
    fail: (code, params) => {
      throw new FakeFailure(code, params);
    },
  };
}

/** Runs a block that never pauses, and gives back what it returned. */
export function runBlock(block: BlockDefinition, ctx: BlockCtx, slots: AnySlotValues = {}) {
  if (block.shape === 'start' || block.run === undefined)
    throw new Error(`${block.name} has no run`);
  return block.run(ctx, slots);
}
