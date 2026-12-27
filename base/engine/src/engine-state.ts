import type {
  BlockDefinition,
  BlockId,
  BlockTime,
  Booking,
  PlainObject,
  PluginApi,
  PluginContents,
  PluginMemory,
  ProgramApi,
  Project,
  SentMessage,
  ThreadId,
} from '@rbs/plugin-api';
import { createRandom } from './random';
import type { RandomSource } from './random';
import type { Thread } from './thread';
import type { Highlight } from './visual-queue';

export type EnginePlugin = {
  name: string;
  contents: PluginContents;
  // From its plugin.ts: a service from these may be off.
  optionalNeeds?: readonly string[];
};

// What the engine needs from the layers around it. The Kernel and Program fill this in at the join.
export type RunParts = {
  // In load order.
  plugins: readonly EnginePlugin[];
  // The live project: the engine reads it fresh, so edits take effect while running.
  readProject(): Project;
  apiFor(plugin: string): PluginApi;
  // Only a headless render has this: a throwaway copy, so its edit steps never reach the real project.
  program?: ProgramApi;
};

export type RunMessage = SentMessage & { sender: string; thread?: ThreadId };

/** A block's definition, and the name of the plugin that adds it. */
export type FoundBlock = { definition: BlockDefinition; plugin: string };

export type EngineState = RunParts & {
  sendMessage(message: RunMessage): void;
  // Called by a breakpoint block, or on reaching a block in `pauseAt`, which it names. A headless run never pauses.
  pauseRun(block?: BlockId): void;
  // The run pauses each time it reaches one of these blocks, as Play asked.
  pauseAt: ReadonlySet<BlockId>;
  // A headless run has no screen, so it books nothing.
  bookHighlight(runTime: number, highlight: Highlight): void;
  blocks: Map<string, FoundBlock>;
  outsideTriggers: Set<string>;
  memories: Map<string, PluginMemory>;
  sharedMemory: Map<string, PlainObject>;
  threads: Map<ThreadId, Thread>;
  nextThreadId: number;
  nextTurn: number;
  random: RandomSource;
  // How many more blocks may run: Infinity normally, 0 while paused, 1 for a step.
  blocksAllowed: number;
  // How many more mouths a headless run may enter, so a loop with an empty mouth ends too.
  mouthsAllowed: number;
  // The run time of the thread that ran last.
  currentTime: number;
  latestTime: number;
  failureCounts: Map<string, number>;
  // How many edit steps running blocks made in this run, against the limit.
  runEdits: number;
  // What plugins recorded instead of playing or drawing. Only a headless render and a rehearsal record.
  bookings: Booking[];
  // The blocks a render was asked to time, and each run of them.
  timedBlocks: ReadonlySet<BlockId>;
  blockTimes: BlockTime[];
  // The live run and the renders of one engine share this, so booking services know when to record.
  renders: Renders;
};

/** The render running blocks now, or the rehearsal. Only one runs at a time: that part never waits, so nothing else can start meanwhile. */
export type Renders = {
  running: EngineState | undefined;
  // The render that ran last, so one that runs in slices knows when another used the plugins in between.
  latest: EngineState | undefined;
};

type StateParts = RunParts & Pick<EngineState, 'sendMessage' | 'pauseRun' | 'bookHighlight'>;

function listBlocks(plugins: readonly EnginePlugin[]): Map<string, FoundBlock> {
  const blocks = new Map<string, FoundBlock>();
  for (const plugin of plugins) {
    for (const definition of plugin.contents.blocks ?? []) {
      blocks.set(`${plugin.name}.${definition.name}`, { definition, plugin: plugin.name });
    }
  }
  return blocks;
}

function listOutsideTriggers(plugins: readonly EnginePlugin[]): Set<string> {
  const names = new Set<string>();
  for (const plugin of plugins) {
    for (const trigger of plugin.contents.triggers ?? []) {
      if (trigger.outside === true) names.add(`${plugin.name}.${trigger.name}`);
    }
  }
  return names;
}

function listMemories(plugins: readonly EnginePlugin[]): Map<string, PluginMemory> {
  const memories = new Map<string, PluginMemory>();
  for (const plugin of plugins) {
    if (plugin.contents.memory !== undefined) memories.set(plugin.name, plugin.contents.memory);
  }
  return memories;
}

export function makeSharedMemory(memories: Map<string, PluginMemory>): Map<string, PlainObject> {
  const shared = new Map<string, PlainObject>();
  for (const [plugin, memory] of memories) shared.set(plugin, structuredClone(memory.shared ?? {}));
  return shared;
}

export function createEngineState(parts: StateParts): EngineState {
  const memories = listMemories(parts.plugins);
  return {
    ...parts,
    blocks: listBlocks(parts.plugins),
    outsideTriggers: listOutsideTriggers(parts.plugins),
    memories,
    // Shared memory is first made when the plugins start, so a clicked stack always has it.
    sharedMemory: makeSharedMemory(memories),
    threads: new Map(),
    nextThreadId: 1,
    nextTurn: 1,
    random: createRandom(0),
    blocksAllowed: Infinity,
    mouthsAllowed: Infinity,
    currentTime: 0,
    latestTime: 0,
    failureCounts: new Map(),
    runEdits: 0,
    bookings: [],
    timedBlocks: new Set(),
    blockTimes: [],
    renders: { running: undefined, latest: undefined },
    pauseAt: new Set(),
  };
}

// A message about a thread carries that thread's run time.
export function sendRunMessage(
  state: EngineState,
  name: string,
  data: PlainObject,
  about: { thread?: Thread; runTime?: number } = {},
): void {
  const runTime = about.runTime ?? about.thread?.time;
  state.sendMessage({ sender: 'run', name, data, runTime, thread: about.thread?.info.id });
}
