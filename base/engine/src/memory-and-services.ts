import { pluginOfName } from '@rbs/plugin-api';
import type { PlainObject, PluginMemory, ServiceName } from '@rbs/plugin-api';
import type { EngineState } from './engine-state';

// A plugin's memory.ts is the key to its memory. Only that plugin's code can import it, so another
// plugin's block reaches it only through that plugin's service, which passes the block's ctx.
export function readMemoryOf(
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

// Only a service from an optional need may be missing; any other is got, or fails clearly.
export function useService<Service>(
  state: EngineState,
  plugin: string,
  name: ServiceName<Service>,
): Service {
  const services = state.apiFor(plugin).services;
  const owner = pluginOfName(name);
  const info = state.plugins.find((candidate) => candidate.name === plugin);
  if (info?.optionalNeeds?.includes(owner) !== true) return services.get(name);
  // For an optional need the block writes `Service | undefined`, so undefined fits its type.
  return services.find(name) as Service;
}
