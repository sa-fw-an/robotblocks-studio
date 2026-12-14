import type {
  AnySlotValues,
  BlockCtx,
  BlockDefinition,
  MayPause,
  PlainObject,
  PluginMemory,
  RunResult,
} from '@rbs/plugin-api';

/** What `ctx.fail` throws in a test, so the test can check the code. */
export class FakeFailure extends Error {
  constructor(readonly code: string) {
    super(`ctx.fail('${code}')`);
  }
}

/** The run, as all threads see it: one shared memory per plugin, the printed lines, the saved files and the data files' text by asset id. */
export type FakeRun = {
  shared: Map<PluginMemory, PlainObject>;
  printed: string[];
  saved: { fileName: string; text: string }[];
  files: Record<string, string>;
};

export function makeFakeRun(files: Record<string, string> = {}): FakeRun {
  return { shared: new Map(), printed: [], saved: [], files };
}

function notInThisFake(what: string): never {
  throw new Error(`The fake ctx has no ${what}`);
}

// The services data's blocks ask for: logic's print, and data's own file saving and loading.
function makeServices(run: FakeRun): Record<string, object> {
  return {
    logic: { print: (_ctx: BlockCtx, text: string) => run.printed.push(text) },
    data: {
      saveFile: (fileName: string, text: string) => run.saved.push({ fileName, text }),
      readFile: (file: { asset: string }) => run.files[file.asset],
    },
  };
}

// Turtle is an optional need and is off here, so its service is undefined, as in a real run.
function serviceIn(services: Record<string, object>, name: string): object | undefined {
  if (name === 'turtle') return undefined;
  return services[name] ?? notInThisFake(`service ${name}`);
}

// The fake keeps one shared memory per definition, made from that same definition, so the type matches.
function sharedMemoryIn(run: FakeRun, definition: PluginMemory): PlainObject {
  const made = run.shared.get(definition) ?? structuredClone(definition.shared ?? {});
  run.shared.set(definition, made);
  return made;
}

/** A thread that runs the stack `stack` in this fake run. */
export function makeFakeCtx(run: FakeRun, stack = 's1'): BlockCtx {
  const services = makeServices(run);
  return {
    sharedMemory: (definition) => sharedMemoryIn(run, definition) as never,
    service: (name) => serviceIn(services, name) as never,
    fail: (code: string) => {
      throw new FakeFailure(code);
    },
    thread: { id: 1, name: '', stack, home: stack },
    block: 'block1',
    memory: () => notInThisFake('thread memory'),
    memoryOf: () => notInThisFake('memoryOf'),
    listThreads: () => notInThisFake('listThreads'),
    now: () => 0,
    value: () => notInThisFake('lazy slots'),
    runMouth: () => notInThisFake('mouths'),
    wait: () => notInThisFake('wait'),
    waitUntil: () => notInThisFake('waitUntil'),
    waitUntilTrue: () => notInThisFake('waitUntilTrue'),
    waitForThreads: () => notInThisFake('waitForThreads'),
    random: () => notInThisFake('random'),
    setting: () => notInThisFake('settings'),
    send: () => notInThisFake('messages'),
    sendFrom: () => notInThisFake('messages'),
    trigger: () => notInThisFake('triggers'),
    findStacks: () => notInThisFake('findStacks'),
    runStack: () => notInThisFake('runStack'),
    isLastBlockOf: () => notInThisFake('isLastBlockOf'),
    stackDepth: 0,
    startThread: () => notInThisFake('startThread'),
    stopThread: () => notInThisFake('stopThread'),
    program: {
      read: () => notInThisFake('project'),
      apply: () => notInThisFake('edit steps'),
      findSlotValues: () => notInThisFake('slot values'),
    },
    pause: () => notInThisFake('pause'),
  };
}

function isGenerator<Result>(result: RunResult<Result>): result is MayPause<Result> {
  return typeof result === 'object' && result !== null && 'next' in result;
}

/** Runs one block to its end, as the engine would, and gives back its value or signal. */
export function runBlock(block: BlockDefinition, ctx: BlockCtx, slots: AnySlotValues = {}) {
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
