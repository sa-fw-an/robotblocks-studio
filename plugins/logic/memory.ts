import type { PluginMemory, Value } from '@rbs/plugin-api';

type LogicThreadMemory = {
  // "Just for this thread" variables, by name key (06 §6.2).
  variables: Record<string, Value>;
  // The inputs of each action call this thread is inside, newest last (06 §6.3).
  calls: Value[][];
};

type LogicSharedMemory = {
  variables: Record<string, Value>;
};

const memory: PluginMemory<LogicThreadMemory, LogicSharedMemory> = {
  thread: { variables: {}, calls: [] },
  shared: { variables: {} },
};

export default memory;
