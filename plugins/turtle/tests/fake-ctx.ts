import { makeCtxStandIns } from '@rbs/kernel';
import type {
  AnySlotValues,
  BlockCtx,
  BlockDefinition,
  MayPause,
  PlainObject,
  PlainValue,
  PluginMemory,
  Project,
  RunResult,
  Signal,
} from '@rbs/plugin-api';
import type { MoveTiming } from '../../music/services';
import { makeFakeStage } from './fake-stage';
import type { FakeStage } from './fake-stage';

/** What `ctx.fail` throws in a test, so the test can check the code. */
export class FakeFailure extends Error {
  constructor(readonly code: string) {
    super(`ctx.fail('${code}')`);
  }
}

/** The run, as all threads see it: one stage, one shared memory per plugin, when music says a move happens,
 * the project's turtle settings by name (a setting not there reads as its default), and the project. */
export type FakeRun = {
  stage: FakeStage;
  shared: Map<PluginMemory, PlainObject>;
  moveTiming: MoveTiming;
  settings: Record<string, PlainValue>;
  project: Project;
};

/** A project with no blocks, for a test to spread and fill. */
export const EMPTY_PROJECT: Project = {
  format: 1,
  id: 'test',
  title: 'Test',
  created: '2026-10-01T10:00:00Z',
  modified: '2026-10-01T10:00:00Z',
  app: 'test',
  plugins: [],
  settings: {},
  pluginData: {},
  assets: [],
  stacks: [],
  blocks: {},
};

/** One thread in the fake run. A test sets `now` and what its mouths run. */
export type FakeThread = {
  ctx: BlockCtx;
  now: number;
  // Runs when a block runs its mouth, like the blocks inside it.
  insideMouth: () => void;
  // The signal the blocks inside give back, like 'break' from a stop block.
  mouthSignal: Signal | undefined;
  sent: { name: string; data: PlainValue }[];
};

export function makeFakeRun(stage: FakeStage = makeFakeStage()): FakeRun {
  return { stage, shared: new Map(), moveTiming: 'at-once', settings: {}, project: EMPTY_PROJECT };
}

// Music's `music.notes` as a turtle block asks it: only when a move happens.
function fakeService(run: FakeRun, name: string): object {
  if (name === 'music.notes') return { moveTiming: () => run.moveTiming };
  return run.stage;
}

function firstMemory(definition: PluginMemory, part: 'thread' | 'shared', stack: string) {
  const first = part === 'thread' ? definition.thread : definition.shared;
  if (typeof first === 'function') return first({ id: 1, name: '', stack, home: stack });
  return structuredClone(first ?? {});
}

type ThreadTiming = Omit<FakeThread, 'ctx'>;

function* runFakeMouth(thread: ThreadTiming): MayPause<Signal | undefined> {
  yield { kind: 'until', time: thread.now };
  thread.insideMouth();
  return thread.mouthSignal;
}

// The fake keeps one memory per definition, made from that same definition, so the type matches.
function memoryParts(
  run: FakeRun,
  stack: string,
): Pick<BlockCtx, 'memory' | 'sharedMemory' | 'memoryOf' | 'listThreads'> {
  const threadMemories = new Map<PluginMemory, PlainObject>();
  const find = (
    store: Map<PluginMemory, PlainObject>,
    definition: PluginMemory,
    part: 'thread' | 'shared',
  ) => {
    const made = store.get(definition) ?? firstMemory(definition, part, stack);
    store.set(definition, made);
    return made;
  };
  return {
    memory: (definition) => find(threadMemories, definition, 'thread') as never,
    sharedMemory: (definition) => find(run.shared, definition, 'shared') as never,
    memoryOf: () => undefined,
    listThreads: () => [],
  };
}

/** A thread that runs the stack `stack`, at run time 0, in this fake run. */
export function makeFakeThread(run: FakeRun, stack = 's1'): FakeThread {
  const thread: ThreadTiming = {
    now: 0,
    insideMouth: () => undefined,
    mouthSignal: undefined,
    sent: [],
  };
  const ctx: BlockCtx = {
    ...makeCtxStandIns(),
    ...memoryParts(run, stack),
    now: () => thread.now,
    service: (name) => fakeService(run, name) as never,
    setting: (setting) => (run.settings[setting.name] ?? setting.default) as never,
    program: { ...makeCtxStandIns().program, read: () => run.project },
    runMouth: () => runFakeMouth(thread),
    fail: (code: string) => {
      throw new FakeFailure(code);
    },
    thread: { id: 1, name: '', stack, home: stack },
    block: 'block1',
    send: (name, data) => thread.sent.push({ name, data }),
  };
  return Object.assign(thread, { ctx });
}

function isGenerator<Result>(result: RunResult<Result>): result is MayPause<Result> {
  return typeof result === 'object' && result !== null && 'next' in result;
}

/** Runs one block to its end in this thread, as the engine would, and gives back its value or signal. */
export function runBlock(block: BlockDefinition, thread: FakeThread, slots: AnySlotValues = {}) {
  if (block.shape === 'start' || block.run === undefined)
    throw new Error(`${block.name} has no run`);
  const result: RunResult<unknown> = block.run(thread.ctx, slots);
  if (!isGenerator(result)) return result;
  for (;;) {
    const step = result.next();
    if (step.done === true) return step.value;
  }
}
