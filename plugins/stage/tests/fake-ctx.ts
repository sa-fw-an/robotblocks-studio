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

function notInThisFake(): never {
  throw new Error('The stage blocks use only service, now and fail');
}

/** A ctx for one thread at this run time, whose only service is the stage service given. */
export function makeFakeCtx(stage: object, now: number): BlockCtx {
  return {
    value: notInThisFake,
    runMouth: notInThisFake,
    wait: notInThisFake,
    waitUntil: notInThisFake,
    waitUntilTrue: notInThisFake,
    waitForThreads: notInThisFake,
    now: () => now,
    random: notInThisFake,
    thread: { id: 1, name: 'Stack 1', stack: 'b1', home: 'b1' },
    block: 'block1',
    memory: notInThisFake,
    sharedMemory: notInThisFake,
    memoryOf: notInThisFake,
    listThreads: notInThisFake,
    setting: notInThisFake,
    // The test hands in the real stage service, so it has the type each block asks for.
    service: () => stage as never,
    send: notInThisFake,
    sendFrom: notInThisFake,
    trigger: notInThisFake,
    findStacks: notInThisFake,
    runStack: notInThisFake,
    isLastBlockOf: notInThisFake,
    stackDepth: 0,
    startThread: notInThisFake,
    stopThread: notInThisFake,
    program: { read: notInThisFake, apply: notInThisFake, findSlotValues: notInThisFake },
    pause: notInThisFake,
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
