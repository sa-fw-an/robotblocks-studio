import type { PluginMemory } from '@rbs/plugin-api';

type MediaSharedMemory = {
  // The sprite ids of the pictures each turtle has shown, by the turtle's stack, so `clear-media` takes them off.
  shown: Record<string, string[]>;
  // Goes up with each picture shown since Play, so every picture gets its own sprite id.
  shownCount: number;
};

const memory: PluginMemory<Record<string, never>, MediaSharedMemory> = {
  shared: { shown: {}, shownCount: 0 },
};

export default memory;
