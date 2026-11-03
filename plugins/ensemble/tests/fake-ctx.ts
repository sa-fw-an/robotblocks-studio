import type {
  AnySlotValues,
  BlockCtx,
  BlockDefinition,
  EditStep,
  FoundStack,
  MayPause,
  Pause,
  PlainObject,
  PlainValue,
  PluginMemory,
  Project,
  RunResult,
  ThreadStatus,
} from '@rbs/plugin-api';
import type { PlayedSoFar } from '../../music/services';
import type { TurtleFacts } from '../../turtle/services';

/** What `ctx.fail` throws in a test, so the test can check the code. */
export class FakeFailure extends Error {
  constructor(readonly code: string) {
    super(`ctx.fail('${code}')`);
  }
}

/** A fake world for one thread: what it can see, and a record of what its blocks asked for. */
export type FakeWorld = {
  ctx: BlockCtx;
  now: number;
  // The start stacks `findStacks('logic.start')` finds, in stack order.
  startStacks: FoundStack[];
  threads: ThreadStatus[];
  turtles: Record<string, TurtleFacts>;
  // Which stack's turtle this thread drives, as the turtle service keeps it.
  drivenStack: string;
  // Is the turtle (or data, or music) plugin on?
  isTurtleOn: boolean;
  isDataOn: boolean;
  isMusicOn: boolean;
  // What each running thread has played, by thread id, as the music service reads it.
  played: Record<number, PlayedSoFar>;
  project: Project;
  applied: EditStep[];
  started: string[];
  stopped: number[];
  triggered: { name: string; data: PlainValue }[];
  sent: { name: string; data: PlainValue }[];
  waits: Pause[];
  moves: { stack: string; x: number; y: number }[];
  shellHues: number[];
  // What the mouth does when a holder runs it.
  insideMouth: () => void;
};

const AT_HOME: TurtleFacts = { x: 0, y: 0, heading: 0, hue: 0 };

function makeProject(): Project {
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
    stacks: [{ top: 's1', x: 100, y: 20 }],
    blocks: {},
  };
}

function notInThisFake(what: string): never {
  throw new Error(`The fake ctx has no ${what}`);
}

function makeTurtleService(world: FakeWorld) {
  return {
    read: (_ctx: BlockCtx, stack: string) => world.turtles[stack] ?? AT_HOME,
    drivenStack: () => world.drivenStack,
    drive: (_ctx: BlockCtx, stack: string) => {
      const before = world.drivenStack;
      world.drivenStack = stack;
      return before;
    },
    moveTo: (_ctx: BlockCtx, stack: string, x: number, y: number) => {
      world.moves.push({ stack, x, y });
    },
    setShellHue: (_ctx: BlockCtx, hue: number) => {
      world.shellHues.push(hue);
    },
  };
}

function makeDataService() {
  return { readHeapEntry: (_ctx: BlockCtx, stack: string, index: number) => `${stack}:${index}` };
}

function makeMusicService(world: FakeWorld) {
  return { readPlayed: (_ctx: BlockCtx, thread: number) => world.played[thread] };
}

function findService(world: FakeWorld, name: string): object | undefined {
  if (name === 'turtle') return world.isTurtleOn ? makeTurtleService(world) : undefined;
  if (name === 'data') return world.isDataOn ? makeDataService() : undefined;
  if (name === 'music') return world.isMusicOn ? makeMusicService(world) : undefined;
  return notInThisFake(`service ${name}`);
}

function* waitFor(world: FakeWorld, pause: Pause): MayPause<void> {
  world.waits.push(pause);
  yield pause;
}

function threadParts(world: FakeWorld): Partial<BlockCtx> {
  return {
    now: () => world.now,
    listThreads: () => world.threads,
    findStacks: (startBlock) => (startBlock === 'logic.start' ? world.startStacks : []),
    startThread: (top) => {
      world.started.push(top);
      return world.started.length + 100;
    },
    stopThread: (id) => {
      world.stopped.push(id);
    },
    trigger: (name, data) => {
      world.triggered.push({ name, data });
      return [];
    },
    send: (name, data) => {
      world.sent.push({ name, data });
    },
    *waitUntil(runTime) {
      world.now = runTime;
      yield* waitFor(world, { kind: 'until', time: runTime });
    },
    *runMouth() {
      yield { kind: 'until', time: world.now };
      world.insideMouth();
      return undefined;
    },
  };
}

function makeCtx(world: FakeWorld, shared: Map<PluginMemory, PlainObject>): BlockCtx {
  const sharedMemoryIn = (definition: PluginMemory): PlainObject => {
    const made = shared.get(definition) ?? structuredClone(definition.shared ?? {});
    shared.set(definition, made);
    return made;
  };
  // The fake fills only the parts ensemble's blocks use, so it is cast to a whole BlockCtx.
  return {
    ...threadParts(world),
    // Each block names the memory and service types it wants; the fake hands out plain objects.
    sharedMemory: (definition) => sharedMemoryIn(definition) as never,
    service: (name) => findService(world, name) as never,
    fail: (code: string) => {
      throw new FakeFailure(code);
    },
    thread: { id: 1, name: 'me', stack: 's1', home: 's1' },
    block: 'block1',
    program: {
      read: () => world.project,
      apply: (step) => {
        world.applied.push(step);
      },
      findSlotValues: () => notInThisFake('slot values'),
    },
  } as BlockCtx;
}

/** A fake world for the thread of stack `s1`, with these start stacks by name. */
export function makeFakeWorld(names: string[] = []): FakeWorld {
  const world: FakeWorld = {
    // Filled in just below, once the world exists for the ctx to read.
    ctx: undefined as never,
    now: 0,
    startStacks: names.map((name, index) => ({ id: `s${String(index + 1)}`, slots: { name } })),
    threads: [],
    turtles: {},
    drivenStack: 's1',
    isTurtleOn: true,
    isDataOn: true,
    isMusicOn: true,
    played: {},
    project: makeProject(),
    applied: [],
    started: [],
    stopped: [],
    triggered: [],
    sent: [],
    waits: [],
    moves: [],
    shellHues: [],
    insideMouth: () => undefined,
  };
  world.ctx = makeCtx(world, new Map());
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
