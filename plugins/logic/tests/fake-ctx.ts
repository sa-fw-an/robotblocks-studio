import { makeCtxStandIns } from '@rbs/kernel';
import type {
  AnySlotValues,
  BlockCtx,
  BlockDefinition,
  BlockId,
  FoundStack,
  MayPause,
  Pause,
  PlainObject,
  PlainValue,
  PluginMemory,
  Project,
  Signal,
  ThreadId,
  Value,
} from '@rbs/plugin-api';
import { FakeFailure, runBlockToEnd } from '../../../base/kernel/tests/run-block';

type FakeSetup = {
  // Values a lazy slot gives back, one per ask, by slot name.
  lazyValues?: Record<string, Value[]>;
  // Signals the mouths give back, one per run of a mouth. Runs past the end give back nothing.
  mouthSignals?: (Signal | undefined)[];
  stacks?: Record<string, FoundStack[]>;
  // What running a stack does, by its top block id, and the signal it ends with.
  stackRuns?: Record<BlockId, () => Signal | undefined>;
  randomNumbers?: number[];
  startedThreads?: ThreadId[];
  pluginData?: Record<string, PlainValue>;
};

/** Everything a block asked the fake ctx for, so a test can check it. */
type FakeRecord = {
  now: number;
  mouthRuns: string[];
  stackRuns: BlockId[];
  waits: Pause[];
  sent: { name: string; data: PlainValue }[];
  triggered: { name: string; data: PlainValue }[];
  pauseCount: number;
  threadMemories: Map<PluginMemory, PlainObject>;
  sharedMemories: Map<PluginMemory, PlainObject>;
};

/** A fake world for one thread: its `ctx`, plus the record of what the block asked for. */
export type FakeWorld = FakeRecord & { ctx: BlockCtx };

const THREAD = { id: 1, name: 'Stack 1', stack: 'b1', home: 'b1' };

function makeProject(pluginData: Record<string, PlainValue>): Project {
  return {
    format: 1,
    id: 'p_test',
    title: 'Test',
    created: '2026-10-22T00:00:00Z',
    modified: '2026-10-22T00:00:00Z',
    app: '0.0.0',
    plugins: [{ name: 'logic', version: 1 }],
    settings: {},
    pluginData,
    assets: [],
    stacks: [],
    blocks: {},
  };
}

function* waitFor(record: FakeRecord, pause: Pause): MayPause<void> {
  record.waits.push(pause);
  yield pause;
}

function waitParts(record: FakeRecord): Pick<BlockCtx, 'wait' | 'waitUntil' | 'waitForThreads'> {
  return {
    *wait(seconds) {
      record.now += seconds;
      yield* waitFor(record, { kind: 'until', time: record.now });
    },
    *waitUntil(runTime) {
      record.now = runTime;
      yield* waitFor(record, { kind: 'until', time: record.now });
    },
    *waitForThreads(ids) {
      yield* waitFor(record, { kind: 'threads', ids });
    },
  };
}

// Lazy slots, mouths and stacks each give the engine one turn at the same time, as a real one may.
function slotAndMouthParts(
  record: FakeRecord,
  setup: FakeSetup,
): Pick<BlockCtx, 'value' | 'runMouth'> {
  const lazyValues = structuredClone(setup.lazyValues ?? {});
  const mouthSignals = [...(setup.mouthSignals ?? [])];
  return {
    *value(slot) {
      yield { kind: 'until', time: record.now };
      const next = lazyValues[slot]?.shift();
      if (next === undefined) throw new Error(`The test gave no more values for the slot ${slot}`);
      return next;
    },
    *runMouth(mouth) {
      record.mouthRuns.push(mouth);
      yield { kind: 'until', time: record.now };
      return mouthSignals.shift();
    },
  };
}

function freshMemory(definition: PluginMemory, part: 'thread' | 'shared'): PlainObject {
  const first = part === 'thread' ? definition.thread : definition.shared;
  if (typeof first === 'function') return first(THREAD);
  return structuredClone(first ?? {});
}

function memoryIn(
  store: Map<PluginMemory, PlainObject>,
  definition: PluginMemory,
  part: 'thread' | 'shared',
): PlainObject {
  const made = store.get(definition) ?? freshMemory(definition, part);
  store.set(definition, made);
  return made;
}

// The fake keeps one memory per definition, made from that same definition, so the type matches.
function memoryParts(
  record: FakeRecord,
): Pick<BlockCtx, 'memory' | 'sharedMemory' | 'memoryOf' | 'listThreads'> {
  return {
    memory: (definition) => memoryIn(record.threadMemories, definition, 'thread') as never,
    sharedMemory: (definition) => memoryIn(record.sharedMemories, definition, 'shared') as never,
    memoryOf: () => undefined,
    listThreads: () => [],
  };
}

function stackParts(
  record: FakeRecord,
  setup: FakeSetup,
): Pick<BlockCtx, 'trigger' | 'findStacks' | 'runStack' | 'isLastBlockOf' | 'stackDepth'> {
  return {
    trigger: (name, data) => {
      record.triggered.push({ name, data });
      return setup.startedThreads ?? [];
    },
    findStacks: (startBlock) => setup.stacks?.[startBlock] ?? [],
    *runStack(top) {
      record.stackRuns.push(top);
      yield { kind: 'until', time: record.now };
      return setup.stackRuns?.[top]?.();
    },
    // The fake runs no real stacks, so no block ends one.
    isLastBlockOf: () => false,
    stackDepth: 0,
  };
}

function otherParts(record: FakeRecord, setup: FakeSetup) {
  const randomNumbers = [...(setup.randomNumbers ?? [])];
  const project = makeProject(setup.pluginData ?? {});
  return {
    *waitUntilTrue() {
      yield* waitFor(record, { kind: 'until', time: record.now });
    },
    now: () => record.now,
    random: () => randomNumbers.shift() ?? 0,
    thread: THREAD,
    block: 'block1',
    sendFrom: (_api: unknown, name: string, data: PlainValue) => {
      record.sent.push({ name, data });
    },
    send: (name: string, data: PlainValue) => {
      record.sent.push({ name, data });
    },
    program: { ...makeCtxStandIns().program, read: () => project },
    pause: () => {
      record.pauseCount++;
    },
    fail: (code: string, params?: PlainObject) => {
      throw new FakeFailure(code, params);
    },
  } satisfies Partial<BlockCtx>;
}

/** Makes a fake ctx for one thread at run time 0, set up with what the test needs. */
export function makeFakeWorld(setup: FakeSetup = {}): FakeWorld {
  const record: FakeRecord = {
    now: 0,
    mouthRuns: [],
    stackRuns: [],
    waits: [],
    sent: [],
    triggered: [],
    pauseCount: 0,
    threadMemories: new Map(),
    sharedMemories: new Map(),
  };
  const ctx: BlockCtx = {
    ...makeCtxStandIns(),
    ...waitParts(record),
    ...slotAndMouthParts(record, setup),
    ...memoryParts(record),
    ...stackParts(record, setup),
    ...otherParts(record, setup),
  };
  return Object.assign(record, { ctx });
}

/** Runs one block in the fake world with these slot values, and gives back its value or signal. */
export function runBlock(block: BlockDefinition, world: FakeWorld, slots: AnySlotValues = {}) {
  return runBlockToEnd(block, world.ctx, slots);
}
