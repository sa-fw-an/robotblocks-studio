import type { AnySlotValues, BlockCtx, BlockDefinition, PlainObject } from '@rbs/plugin-api';

function notInThisFake(): never {
  throw new Error('The sensors blocks use only service, memory, now and waitUntilTrue');
}

/** A ctx for one thread of the stack `s1` at run time 2.5, with these services and one thread memory. */
export function makeFakeCtx(services: Record<string, object>, threadMemory: PlainObject = {}) {
  const ctx: BlockCtx = {
    value: notInThisFake,
    runMouth: notInThisFake,
    wait: notInThisFake,
    waitUntil: notInThisFake,
    *waitUntilTrue(check) {
      while (!check()) yield { kind: 'until', time: 0 };
    },
    waitForThreads: notInThisFake,
    now: () => 2.5,
    random: notInThisFake,
    thread: { id: 1, name: 'Stack 1', stack: 's1', home: 's1' },
    block: 'block1',
    // One plugin's memory is enough for these blocks, and the test hands in its shape.
    memory: () => threadMemory as never,
    sharedMemory: notInThisFake,
    memoryOf: notInThisFake,
    listThreads: notInThisFake,
    setting: notInThisFake,
    service: (name) => {
      // Turtle is an optional need, so with no turtle given its service is undefined, as in a real run.
      if (name === 'turtle' && services[name] === undefined) return undefined as never;
      const service = services[name];
      if (service === undefined) throw new Error(`No ${name} service in this fake`);
      // The test hands in each service under its name, so it has the type the block asks for.
      return service as never;
    },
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
    fail: notInThisFake,
  };
  return ctx;
}

/** Runs a block to its end, calling `whilePaused` each time it pauses, and gives back what it returned. */
export function runBlock(
  block: BlockDefinition,
  ctx: BlockCtx,
  slots: AnySlotValues = {},
  whilePaused: () => void = () => undefined,
): unknown {
  if (block.shape === 'start' || block.run === undefined)
    throw new Error(`${block.name} has no run`);
  const result: unknown = block.run(ctx, slots);
  if (!isGenerator(result)) return result;
  let step = result.next();
  while (step.done !== true) {
    whilePaused();
    step = result.next();
  }
  return step.value;
}

function isGenerator(value: unknown): value is Generator {
  return typeof value === 'object' && value !== null && Symbol.iterator in value;
}
