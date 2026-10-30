import type { PlainObject, PluginMemory, ThreadStartCtx } from '@rbs/plugin-api';
import type { EngineState } from './engine-state';
import { readMemoryOf, useService } from './memory-and-services';
import { makeRunProgram } from './run-edits';
import type { Thread } from './thread';

/** The part of a block's ctx a plugin's `threadStarted` hook gets for a new thread (06 §4.1). */
export function makeThreadStartCtx(
  state: EngineState,
  thread: Thread,
  plugin: string,
): ThreadStartCtx {
  return {
    thread: thread.info,
    now: () => thread.time,
    // Both memories were made from this same memory.ts, which is what gives them their types.
    memory: <Memory extends PlainObject>(definition: PluginMemory<Memory>) =>
      readMemoryOf(state, thread.memory, definition) as Memory,
    sharedMemory: <Shared extends PlainObject>(definition: PluginMemory<PlainObject, Shared>) =>
      readMemoryOf(state, state.sharedMemory, definition) as Shared,
    service: (name) => useService(state, plugin, name),
    program: makeRunProgram(state, state.program ?? state.apiFor(plugin).program),
  };
}
