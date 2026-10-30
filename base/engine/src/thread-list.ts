import type { PlainValue, ThreadStatus } from '@rbs/plugin-api';
import type { EngineState } from './engine-state';
import type { Thread } from './thread';

// Copies, so a tool that shows them can never change a running thread (06 §5.1).
function listStatusFields(state: EngineState, thread: Thread): Record<string, PlainValue> {
  const fields: Record<string, PlainValue> = {};
  for (const [plugin, memory] of state.memories) {
    const values = thread.memory.get(plugin);
    for (const field of memory.showInStatus ?? []) {
      const value = values?.[field];
      if (value !== undefined) fields[`${plugin}.${field}`] = structuredClone(value);
    }
    if (values === undefined || memory.statusFields === undefined) continue;
    const worked = memory.statusFields(values, state.sharedMemory.get(plugin) ?? {});
    for (const [field, value] of Object.entries(worked)) {
      fields[`${plugin}.${field}`] = structuredClone(value);
    }
  }
  return fields;
}

/** Every thread running now, in the order they started, with their `showInStatus` fields (11 §6.1). */
export function listThreads(state: EngineState): ThreadStatus[] {
  return [...state.threads.values()].map((thread) => ({
    ...thread.info,
    time: thread.time,
    fields: listStatusFields(state, thread),
  }));
}
