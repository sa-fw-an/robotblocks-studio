import type { PluginInfo } from '@rbs/plugin-api';

/** The plugins an opened project uses that are off: ones to offer to turn on, and ones the app doesn't have (03 §11.4). */
export type PluginsToOffer = { canTurnOn: string[]; notInCatalog: string[] };

/** Sorts the plugins a project uses, like its saved plugin list, by whether they are on, can be turned on, or are missing. */
export function findPluginsToOffer(
  used: readonly string[],
  catalog: readonly PluginInfo[],
  on: readonly string[],
): PluginsToOffer {
  const off = used.filter((plugin) => !on.includes(plugin));
  const isInCatalog = (plugin: string) => catalog.some((info) => info.name === plugin);
  return {
    canTurnOn: off.filter(isInCatalog),
    notInCatalog: off.filter((plugin) => !isInCatalog(plugin)),
  };
}
