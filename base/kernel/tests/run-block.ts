import type {
  AnySlotValues,
  BlockCtx,
  BlockDefinition,
  MayPause,
  PlainObject,
  RunResult,
} from '@rbs/plugin-api';

/** What a fake `ctx.fail` throws, so a test can check the code and the values its words use. */
export class FakeFailure extends Error {
  constructor(
    readonly code: string,
    readonly params?: PlainObject,
  ) {
    const words = params === undefined ? '' : `, ${JSON.stringify(params)}`;
    super(`ctx.fail('${code}'${words})`);
  }
}

function isGenerator<Result>(result: RunResult<Result>): result is MayPause<Result> {
  return typeof result === 'object' && result !== null && 'next' in result;
}

/** Runs one block to its end, as the engine would, and gives back its value or signal. */
export function runBlockToEnd(block: BlockDefinition, ctx: BlockCtx, slots: AnySlotValues = {}) {
  if (block.shape === 'start' || block.run === undefined) {
    throw new Error(`${block.name} has no run`);
  }
  const result: RunResult<unknown> = block.run(ctx, slots);
  if (!isGenerator(result)) return result;
  for (;;) {
    const step = result.next();
    if (step.done === true) return step.value;
  }
}
