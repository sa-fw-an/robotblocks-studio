import type { PlainObject, PluginMemory, Value } from '@rbs/plugin-api';

type DataSharedMemory = {
  // One heap per stack, by the stack's top block id, like the turtles: a finished thread's heap
  // stays readable, and actions use their caller's heap. Play makes this fresh (11 §6.3).
  heaps: Record<string, Value[]>;
  // Dictionaries by name key, shared by every thread, like variables (11 §6.3).
  dictionaries: Record<string, Record<string, Value>>;
};

const memory: PluginMemory<PlainObject, DataSharedMemory> = {
  shared: { heaps: {}, dictionaries: {} },
};

export default memory;
