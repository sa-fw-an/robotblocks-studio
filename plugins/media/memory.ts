import type { PluginMemory } from '@rbs/plugin-api';

type MediaSharedMemory = {
  // The sprite ids of the pictures each turtle has shown, by the turtle's stack, so `clear-media` takes them off.
  shown: Record<string, string[]>;
};

const memory: PluginMemory<Record<string, never>, MediaSharedMemory> = {
  shared: { shown: {} },
};

export default memory;
