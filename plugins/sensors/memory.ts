import type { PluginMemory } from '@rbs/plugin-api';

type SensorsThreadMemory = {
  // The last answer an `ask` block got in this thread; 0 before any.
  answer: number | string;
};

const memory: PluginMemory<SensorsThreadMemory> = {
  thread: { answer: 0 },
};

export default memory;
