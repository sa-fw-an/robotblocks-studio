import type {
  BlockCtx,
  BlockId,
  MayPause,
  PlainObject,
  PluginMemory,
  ServiceName,
  Signal,
  StartThreadOptions,
  ThreadId,
  Value,
} from '@rbs/plugin-api';
import { BlockFailure } from './block-failure';
import type { EngineState } from './engine-state';
import { findStacks } from './stack-lookup';
import type { Thread } from './thread';
import { endThread, startThread, startTriggeredStacks } from './threads';
import { waitForThreads, waitUntil, waitUntilTrue } from './waits';

export type BlockPlace = { id: BlockId; top: BlockId; plugin: string };

// The block runner hands these in, so this file doesn't need to import it.
export type BlockRunners = {
  value: (slot: string) => MayPause<Value>;
  runMouth: (mouth: string, isReversed: boolean) => MayPause<Signal | undefined>;
  runStack: (top: BlockId) => MayPause<Signal | undefined>;
};

// A block can only reach its own plugin's memory (06 §5.1).
function readOwnMemory(
  state: EngineState,
  memories: Map<string, PlainObject>,
  plugin: string,
  definition: PluginMemory,
): PlainObject {
  const memory = memories.get(plugin);
  if (memory === undefined || state.memories.get(plugin) !== definition) {
    throw new Error(`A ${plugin} block can only use the memory.ts of the ${plugin} plugin`);
  }
  return memory;
}

function startHelperOrThread(
  state: EngineState,
  thread: Thread,
  top: BlockId,
  options: StartThreadOptions = {},
): ThreadId {
  const started = startThread(state, {
    top,
    // A time earlier than this thread's is treated as this thread's time (06 §6.1).
    time: Math.max(options.at ?? thread.time, thread.time),
    starter: thread,
    helperOwner: options.helper === true ? thread.info.id : undefined,
  });
  return started.info.id;
}

type ThreadControls = Pick<
  BlockCtx,
  'send' | 'trigger' | 'findStacks' | 'startThread' | 'stopThread'
>;

function makeThreadControls(state: EngineState, thread: Thread, plugin: string): ThreadControls {
  return {
    send: (name, data) => {
      state.sendMessage({
        sender: plugin,
        name,
        data,
        runTime: thread.time,
        thread: thread.info.id,
      });
    },
    trigger: (name, data) =>
      startTriggeredStacks(state, name, data, { time: thread.time, starter: thread }).map(
        (started) => started.info.id,
      ),
    findStacks: (startBlock) => findStacks(state, startBlock),
    startThread: (top, options) => startHelperOrThread(state, thread, top, options),
    stopThread: (id) => {
      const target = state.threads.get(id);
      if (target !== undefined) endThread(state, target);
    },
  };
}

export function makeBlockCtx(
  state: EngineState,
  thread: Thread,
  place: BlockPlace,
  runners: BlockRunners,
): BlockCtx {
  return {
    ...makeThreadControls(state, thread, place.plugin),
    value: runners.value,
    runMouth: (mouth, options) => runners.runMouth(mouth, options?.reverse === true),
    wait: (seconds) => waitUntil(thread.time + seconds),
    waitUntil,
    waitUntilTrue: (check) => waitUntilTrue(thread, check),
    waitForThreads: (ids) => waitForThreads(state, ids),
    now: () => thread.time,
    random: () => state.random(),
    thread: thread.info,
    // It was made from this same memory.ts, which is what gives it this type.
    memory: <Memory extends PlainObject>(definition: PluginMemory<Memory>) =>
      readOwnMemory(state, thread.memory, place.plugin, definition) as Memory,
    // It was made from this same memory.ts, which is what gives it this type.
    sharedMemory: <Shared extends PlainObject>(definition: PluginMemory<PlainObject, Shared>) =>
      readOwnMemory(state, state.sharedMemory, place.plugin, definition) as Shared,
    // A missing need turns the plugin off, so only an optional need can be undefined; its type says so (03 §6).
    service: <Service>(name: ServiceName<Service>) =>
      state.apiFor(place.plugin).services.find(name) as Service,
    runStack: runners.runStack,
    program: state.apiFor(place.plugin).program,
    pause: () => {
      state.pauseRun();
    },
    fail: (code, params) => {
      throw new BlockFailure(code, params);
    },
  };
}
