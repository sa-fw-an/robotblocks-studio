import type {
  AnySlotValues,
  BlockCtx,
  BlockDefinition,
  FoundStack,
  MayPause,
  PlainObject,
  PlainValue,
  PluginApi,
  PluginMemory,
  Project,
  RunResult,
  SettingDefinition,
  Signal,
} from '@rbs/plugin-api';
import type { HitBooking, NoteBooking, SoundService } from '../../sound/services';
import { makeNoteHearers } from '../note-hearers';

/** What `ctx.fail` throws in a test, so the test can check the code. */
export class FakeFailure extends Error {
  constructor(readonly code: string) {
    super(`ctx.fail('${code}')`);
  }
}

/** What the blocks inside a mouth do, given the same ctx: usually running more blocks. */
type MouthRun = (ctx: BlockCtx) => MayPause<Signal | undefined>;

type FakeSetup = {
  // What each mouth does, one per run of a mouth, in the order the mouths run.
  mouths?: MouthRun[];
  settings?: Record<string, PlainValue>;
  stacks?: Record<string, FoundStack[]>;
  // Services other than sound, by name, like `stage.grids`. Music's own `music.notes` is a fresh one unless given here.
  services?: Record<string, object>;
  // The project `ctx.program.read` gives. Left out, an empty one.
  pluginData?: Project['pluginData'];
  blocks?: Project['blocks'];
};

/** A fake sound service that writes down every booking, so tests make no sound. */
export type FakeSound = SoundService & {
  notes: NoteBooking[];
  hits: HitBooking[];
  previewNotes: Omit<NoteBooking, 'at'>[];
  masterVolumes: { volume: number; at: number }[];
};

export function makeFakeSound(): FakeSound {
  const notes: NoteBooking[] = [];
  const hits: HitBooking[] = [];
  const previewNotes: Omit<NoteBooking, 'at'>[] = [];
  const masterVolumes: { volume: number; at: number }[] = [];
  return {
    notes,
    hits,
    previewNotes,
    masterVolumes,
    registerInstrument: () => undefined,
    listInstruments: () => [],
    listTunedInstruments: () => [],
    load: () => Promise.resolve({ failed: [] }),
    play: (note) => notes.push(note),
    hit: (hit) => hits.push(hit),
    playNow: (note) => previewNotes.push(note),
    hitNow: () => undefined,
    setMasterVolume: (volume, at) => masterVolumes.push({ volume, at }),
    silence: () => undefined,
    stopInstrument: () => undefined,
    holdNow: () => undefined,
    releaseNow: () => undefined,
    playPreview: () => () => undefined,
  };
}

type FakeRecord = {
  now: number;
  sound: FakeSound;
  sent: { name: string; data: PlainValue; runTime: number }[];
  started: { top: string; runTime: number; isHelper: boolean }[];
  // Stacks run inside this thread, like an action a beat hook runs.
  ran: { top: string; runTime: number }[];
  threadMemories: Map<PluginMemory, PlainObject>;
  sharedMemories: Map<PluginMemory, PlainObject>;
};

/** A fake world for one thread: its `ctx`, plus a record of what the blocks did. */
export type FakeWorld = FakeRecord & { ctx: BlockCtx };

const THREAD = { id: 1, name: 'Stack 1', stack: 's1', home: 's1' };

function notInThisFake(what: string): never {
  throw new Error(`The fake ctx has no ${what}`);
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

function timeParts(record: FakeRecord): Pick<BlockCtx, 'wait' | 'waitUntil' | 'now'> {
  return {
    *wait(seconds) {
      record.now += seconds;
      yield { kind: 'until', time: record.now };
    },
    *waitUntil(runTime) {
      record.now = Math.max(record.now, runTime);
      yield { kind: 'until', time: record.now };
    },
    now: () => record.now,
  };
}

function threadParts(record: FakeRecord, setup: FakeSetup) {
  return {
    findStacks: (startBlock: string) => setup.stacks?.[startBlock] ?? [],
    startThread: (top: string, options?: { helper?: boolean }) => {
      record.started.push({ top, runTime: record.now, isHelper: options?.helper === true });
      return record.started.length + 1;
    },
    *runStack(top: string) {
      record.ran.push({ top, runTime: record.now });
      yield* [];
      return undefined;
    },
    isLastBlockOf: () => false,
    stackDepth: 0,
    send: (name: string, data: PlainValue) => {
      record.sent.push({ name, data, runTime: record.now });
    },
    sendFrom: (_api: PluginApi, name: string, data: PlainValue) => {
      record.sent.push({ name, data, runTime: record.now });
    },
  } satisfies Partial<BlockCtx>;
}

function partsMusicNeverUses() {
  return {
    fail: (code: string) => {
      throw new FakeFailure(code);
    },
    value: () => notInThisFake('lazy slots'),
    waitUntilTrue: () => notInThisFake('waitUntilTrue'),
    waitForThreads: () => notInThisFake('waitForThreads'),
    random: () => 0,
    thread: THREAD,
    block: 'block1',
    trigger: () => notInThisFake('triggers'),
    stopThread: () => notInThisFake('stopThread'),
    pause: () => notInThisFake('pause'),
  } satisfies Partial<BlockCtx>;
}

function fakeProject(setup: FakeSetup): Project {
  return {
    format: 1,
    id: 'fake',
    title: '',
    created: '',
    modified: '',
    app: '',
    plugins: [],
    settings: {},
    pluginData: setup.pluginData ?? {},
    assets: [],
    stacks: [],
    blocks: setup.blocks ?? {},
  };
}

/** Makes a fake ctx for one thread at run time 0, with a fake sound service. */
export function makeFakeWorld(setup: FakeSetup = {}): FakeWorld {
  const record: FakeRecord = {
    now: 0,
    sound: makeFakeSound(),
    sent: [],
    started: [],
    ran: [],
    threadMemories: new Map(),
    sharedMemories: new Map(),
  };
  const mouths = [...(setup.mouths ?? [])];
  const ownServices: Record<string, object> = {
    sound: record.sound,
    'music.notes': makeNoteHearers(),
  };
  const ctx: BlockCtx = {
    ...timeParts(record),
    ...threadParts(record, setup),
    *runMouth() {
      yield { kind: 'until', time: record.now };
      const mouth = mouths.shift();
      return mouth === undefined ? undefined : yield* mouth(ctx);
    },
    // Cast: each memory is made from the very memory.ts definition the block asks with, so its type matches.
    memory: (definition) => memoryIn(record.threadMemories, definition, 'thread') as never,
    // Cast: as for `memory`, the shared memory is made from the definition the block asks with.
    sharedMemory: (definition) => memoryIn(record.sharedMemories, definition, 'shared') as never,
    memoryOf: () => undefined,
    listThreads: () => [],
    // Cast: a test sets each setting to a value of the type that setting holds.
    setting: <Setting extends SettingDefinition>(setting: Setting) =>
      (setup.settings?.[setting.name] ?? setting.default) as Setting['default'],
    // Cast: music asks for the sound service and its own note hearers by their types; a test hands in any other it needs, else it is off.
    service: (name) => (setup.services?.[name] ?? ownServices[name]) as never,
    program: {
      read: () => fakeProject(setup),
      apply: () => notInThisFake('edit steps'),
      findSlotValues: () => notInThisFake('slot values'),
    },
    ...partsMusicNeverUses(),
  };
  return Object.assign(record, { ctx });
}

function isGenerator<Result>(result: RunResult<Result>): result is MayPause<Result> {
  return typeof result === 'object' && result !== null && 'next' in result;
}

function* asGenerator<Result>(result: RunResult<Result>): MayPause<Result> {
  if (isGenerator(result)) return yield* result;
  yield { kind: 'until', time: 0 };
  return result;
}

/** Runs one block with these slot values inside a run, for use inside a mouth, and gives back its result. */
export function* runInside(
  block: BlockDefinition,
  ctx: BlockCtx,
  slots: AnySlotValues = {},
): MayPause<unknown> {
  if (block.shape === 'start' || block.run === undefined)
    throw new Error(`${block.name} has no run`);
  return yield* asGenerator<unknown>(block.run(ctx, slots));
}

/** A mouth that runs these blocks one after another. */
export function mouthOf(...blocks: [BlockDefinition, AnySlotValues?][]): MouthRun {
  return function* (ctx) {
    for (const [block, slots] of blocks) yield* runInside(block, ctx, slots);
    return undefined;
  };
}

/** Runs one block in the fake world to its end, as the engine would, and gives back what it returned. */
export function runBlock(block: BlockDefinition, world: FakeWorld, slots: AnySlotValues = {}) {
  if (block.shape === 'start' || block.run === undefined)
    throw new Error(`${block.name} has no run`);
  const result = asGenerator<unknown>(block.run(world.ctx, slots));
  for (;;) {
    const step = result.next();
    if (step.done === true) return step.value;
  }
}
