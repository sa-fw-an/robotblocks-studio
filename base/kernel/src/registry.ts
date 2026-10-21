import type {
  BlockDefinition,
  PluginContents,
  PluginMemory,
  RunHooks,
  SlotTypeDefinition,
  TriggerDefinition,
  UpgradeStep,
  ValueTypeDefinition,
} from '@rbs/plugin-api';

/** Everything the plugins that are on have added (03 §5). Names are full names, like `logic.repeat`. */
export type Registry = {
  blocks: Map<string, BlockDefinition>;
  slotTypes: Map<string, SlotTypeDefinition>;
  valueTypes: Map<string, ValueTypeDefinition>;
  messages: Set<string>;
  triggers: Map<string, TriggerDefinition>;
  services: Map<string, object>;
  // These three are kept by plugin name, in load order.
  memory: Map<string, PluginMemory>;
  upgrades: Map<string, UpgradeStep[]>;
  runHooks: Map<string, RunHooks>;
};

export function makeEmptyRegistry(): Registry {
  return {
    blocks: new Map(),
    slotTypes: new Map(),
    valueTypes: new Map(),
    messages: new Set(),
    triggers: new Map(),
    services: new Map(),
    memory: new Map(),
    upgrades: new Map(),
    runHooks: new Map(),
  };
}

function addByFullName<Item extends { name: string }>(
  added: Map<string, Item>,
  plugin: string,
  items: readonly Item[] = [],
): void {
  for (const item of items) {
    const fullName = `${plugin}.${item.name}`;
    if (added.has(fullName)) throw new Error(`${plugin} adds "${item.name}" twice`);
    added.set(fullName, item);
  }
}

export function register(registry: Registry, plugin: string, contents: PluginContents): void {
  addByFullName(registry.blocks, plugin, contents.blocks);
  addByFullName(registry.slotTypes, plugin, contents.slotTypes);
  addByFullName(registry.valueTypes, plugin, contents.valueTypes);
  addByFullName(registry.triggers, plugin, contents.triggers);
  for (const message of contents.messages ?? []) registry.messages.add(`${plugin}.${message}`);
  if (contents.memory) registry.memory.set(plugin, contents.memory);
  if (contents.upgrades) registry.upgrades.set(plugin, contents.upgrades);
  if (contents.run) registry.runHooks.set(plugin, contents.run);
}

/** Tells whether a full name, like `sound.mixer`, or a service name, like `sound`, is this plugin's. */
export function isOwnedBy(name: string, plugin: string): boolean {
  return name === plugin || name.startsWith(`${plugin}.`);
}

function removeOwned(added: Map<string, unknown> | Set<string>, plugin: string): void {
  for (const name of added.keys()) if (isOwnedBy(name, plugin)) added.delete(name);
}

export function removePlugin(registry: Registry, plugin: string): void {
  removeOwned(registry.blocks, plugin);
  removeOwned(registry.slotTypes, plugin);
  removeOwned(registry.valueTypes, plugin);
  removeOwned(registry.messages, plugin);
  removeOwned(registry.triggers, plugin);
  removeOwned(registry.services, plugin);
  registry.memory.delete(plugin);
  registry.upgrades.delete(plugin);
  registry.runHooks.delete(plugin);
}
