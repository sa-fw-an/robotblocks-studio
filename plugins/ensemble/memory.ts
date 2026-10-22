import type { PlainObject, PluginMemory } from '@rbs/plugin-api';

type EnsembleSharedMemory = {
  // Names given by `set-name` while running, by the stack's top block id. Play makes this fresh,
  // so every turtle starts again with its start block's name.
  names: Record<string, string>;
};

const memory: PluginMemory<PlainObject, EnsembleSharedMemory> = {
  shared: { names: {} },
};

export default memory;
