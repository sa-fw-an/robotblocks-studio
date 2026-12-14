import type {
  AnySlotValues,
  BlockCtx,
  BlockDefinition,
  EditStep,
  MayPause,
  Project,
  ProjectBlock,
  RunResult,
} from '@rbs/plugin-api';

/** What `ctx.fail` throws in a test, so the test can check the code. */
export class FakeFailure extends Error {
  constructor(readonly code: string) {
    super(`ctx.fail('${code}')`);
  }
}

/** A fake world for the thread of stack `s1`: the project it reads, and what its blocks asked for. */
export type FakeWorld = {
  ctx: BlockCtx;
  now: number;
  project: Project;
  applied: EditStep[];
  started: string[];
  stackRuns: string[];
};

function makeProject(blocks: Record<string, ProjectBlock>, tops: string[]): Project {
  return {
    format: 1,
    id: 'p_test',
    title: 'Test',
    created: '2026-10-22T00:00:00Z',
    modified: '2026-10-22T00:00:00Z',
    app: '0.0.0',
    plugins: [],
    settings: {},
    pluginData: {},
    assets: [],
    stacks: tops.map((top, index) => ({ top, x: 100, y: 20 + index * 100 })),
    blocks,
  };
}

function notInThisFake(what: string): never {
  throw new Error(`The fake ctx has no ${what}`);
}

function makeCtx(world: FakeWorld): BlockCtx {
  const parts: Partial<BlockCtx> = {
    thread: { id: 1, name: '', stack: 's1', home: 's1' },
    block: 'block1',
    now: () => world.now,
    fail: (code: string) => {
      throw new FakeFailure(code);
    },
    *wait(seconds) {
      world.now += seconds;
      yield { kind: 'until', time: world.now };
    },
    *runStack(top) {
      world.stackRuns.push(top);
      yield { kind: 'until', time: world.now };
      return undefined;
    },
    isLastBlockOf: () => false,
    stackDepth: 0,
    startThread: (top) => {
      world.started.push(top);
      return 2;
    },
    program: {
      read: () => world.project,
      apply: (step) => {
        world.applied.push(step);
      },
      findSlotValues: () => notInThisFake('slot values'),
    },
  };
  // The blocks under test use only these parts; any other part would be a missing fake.
  return parts as BlockCtx;
}

/** A fake world whose project holds these blocks, with these stack tops in this order. */
export function makeFakeWorld(blocks: Record<string, ProjectBlock> = {}, tops: string[] = []) {
  const world: FakeWorld = {
    ctx: undefined as never,
    now: 0,
    project: makeProject(blocks, tops),
    applied: [],
    started: [],
    stackRuns: [],
  };
  world.ctx = makeCtx(world);
  return world;
}

function isGenerator<Result>(result: RunResult<Result>): result is MayPause<Result> {
  return typeof result === 'object' && result !== null && 'next' in result;
}

/** Runs one block to its end, as the engine would, and gives back its value or signal. */
export function runBlock(block: BlockDefinition, world: FakeWorld, slots: AnySlotValues = {}) {
  if (block.shape === 'start' || block.run === undefined) {
    throw new Error(`${block.name} has no run`);
  }
  const result: RunResult<unknown> = block.run(world.ctx, slots);
  if (!isGenerator(result)) return result;
  for (;;) {
    const step = result.next();
    if (step.done === true) return step.value;
  }
}
