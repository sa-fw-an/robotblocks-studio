import type {
  BlockCtx,
  BlockId,
  MayPause,
  PlainObject,
  PlainValue,
  PluginApi,
  PluginMemory,
  ServiceName,
  Signal,
  StartThreadOptions,
  ThreadId,
  Value,
} from '@rbs/plugin-api';
import { checkCanSend } from '@rbs/kernel';
import { BlockFailure } from './block-failure';
import type { EngineState } from './engine-state';
import { makeRunProgram } from './run-edits';
import { listThreads } from './thread-list';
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

// A plugin's memory.ts is the key to its memory. Only that plugin's code can import it, so another
// plugin's block reaches it only through that plugin's service, which passes the block's ctx (06 §5.1).
function readMemoryOf(
  state: EngineState,
  memories: Map<string, PlainObject>,
  definition: PluginMemory,
): PlainObject {
  for (const [plugin, pluginMemory] of state.memories) {
    const memory = memories.get(plugin);
    if (pluginMemory === definition && memory !== undefined) return memory;
  }
  throw new Error('This memory.ts is not the memory of a plugin that is on');
}

// Only a service from an optional need may be missing; any other is got, or fails clearly (03 §6).
function useService<Service>(
  state: EngineState,
  plugin: string,
  name: ServiceName<Service>,
): Service {
  const services = state.apiFor(plugin).services;
  const owner = name.split('.')[0] ?? name;
  const info = state.plugins.find((candidate) => candidate.name === plugin);
  if (info?.optionalNeeds?.includes(owner) !== true) return services.get(name);
  // For an optional need the block writes `Service | undefined`, so undefined fits its type (03 §6).
  return services.find(name) as Service;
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
  'send' | 'sendFrom' | 'trigger' | 'findStacks' | 'startThread' | 'stopThread'
>;

function sendOnThread(
  state: EngineState,
  thread: Thread,
  plugin: string,
  message: { name: string; data: PlainValue },
): void {
  const sender = state.plugins.find((candidate) => candidate.name === plugin);
  checkCanSend(plugin, message.name, sender?.contents.messages);
  state.sendMessage({ sender: plugin, ...message, runTime: thread.time, thread: thread.info.id });
}

// Each plugin gets its own api object, so the api says which plugin is sending (03 §4.3).
function ownerOfApi(state: EngineState, api: PluginApi): string {
  const owner = state.plugins.find((plugin) => state.apiFor(plugin.name) === api);
  if (owner === undefined) throw new Error('This api is not the api of a plugin that is on');
  return owner.name;
}

function makeThreadControls(state: EngineState, thread: Thread, plugin: string): ThreadControls {
  return {
    send: (name, data) => {
      sendOnThread(state, thread, plugin, { name, data });
    },
    sendFrom: (api, name, data) => {
      sendOnThread(state, thread, ownerOfApi(state, api), { name, data });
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
    // Both memories were made from this same memory.ts, which is what gives them their types.
    memory: <Memory extends PlainObject>(definition: PluginMemory<Memory>) =>
      readMemoryOf(state, thread.memory, definition) as Memory,
    memoryOf: <Memory extends PlainObject>(id: ThreadId, definition: PluginMemory<Memory>) => {
      const other = state.threads.get(id);
      if (other === undefined) return undefined;
      return readMemoryOf(state, other.memory, definition) as Memory;
    },
    listThreads: () => listThreads(state),
    sharedMemory: <Shared extends PlainObject>(definition: PluginMemory<PlainObject, Shared>) =>
      readMemoryOf(state, state.sharedMemory, definition) as Shared,
    setting: (setting) => state.apiFor(place.plugin).settings.read(setting),
    service: (name) => useService(state, place.plugin, name),
    runStack: runners.runStack,
    program: makeRunProgram(state, state.program ?? state.apiFor(place.plugin).program),
    pause: () => {
      state.pauseRun();
    },
    fail: (code, params) => {
      throw new BlockFailure(code, params);
    },
  };
}
