import type { PluginInfo } from '@rbs/plugin-api';
import type { Preset, PresetChanges } from './presets';

function findInfo(catalog: readonly PluginInfo[], plugin: string): PluginInfo | undefined {
  return catalog.find((info) => info.name === plugin);
}

/** The plugins this one needs, and their needs in turn, that are off: turning it on turns them on too. */
export function findNeedsThatAreOff(
  catalog: readonly PluginInfo[],
  on: readonly string[],
  plugin: string,
): string[] {
  const found: string[] = [];
  const waiting = [...(findInfo(catalog, plugin)?.needs ?? [])];
  for (let need = waiting.shift(); need !== undefined; need = waiting.shift()) {
    if (on.includes(need) || found.includes(need)) continue;
    found.push(need);
    waiting.push(...(findInfo(catalog, need)?.needs ?? []));
  }
  return found;
}

/** The plugins that are on and need this one, directly or through another: turning it off turns them off too. */
export function findPluginsThatNeed(
  catalog: readonly PluginInfo[],
  on: readonly string[],
  plugin: string,
): string[] {
  const found: string[] = [];
  const waiting = [plugin];
  for (let needed = waiting.shift(); needed !== undefined; needed = waiting.shift()) {
    for (const name of on) {
      const needsIt = findInfo(catalog, name)?.needs.includes(needed) ?? false;
      if (!needsIt || found.includes(name)) continue;
      found.push(name);
      waiting.push(name);
    }
  }
  return found;
}

/** The user's changes after turning these plugins on. Their needs are added when the set loads. */
export function turnPluginsOn(
  preset: Preset,
  changes: PresetChanges,
  plugins: readonly string[],
): PresetChanges {
  const added = plugins.filter((plugin) => !preset.plugins.includes(plugin));
  return {
    pluginsOn: [...changes.pluginsOn.filter((plugin) => !added.includes(plugin)), ...added],
    pluginsOff: changes.pluginsOff.filter((plugin) => !plugins.includes(plugin)),
  };
}

/** The user's changes after turning these plugins off. A need nothing chose any more goes off by itself. */
export function turnPluginsOff(changes: PresetChanges, plugins: readonly string[]): PresetChanges {
  return {
    pluginsOn: changes.pluginsOn.filter((plugin) => !plugins.includes(plugin)),
    pluginsOff: [...changes.pluginsOff.filter((plugin) => !plugins.includes(plugin)), ...plugins],
  };
}

/** The user's stored changes, made to fit a preset that has grown since they were stored. What the preset now has
 * that needs a plugin they turned off stays off too, or it would bring that plugin back. */
export function keepPluginsOff(
  catalog: readonly PluginInfo[],
  preset: Preset,
  changes: PresetChanges,
): PresetChanges {
  const all = preset.plugins.flatMap((plugin) => [
    plugin,
    ...findNeedsThatAreOff(catalog, preset.plugins, plugin),
  ]);
  const needing = changes.pluginsOff.flatMap((off) => findPluginsThatNeed(catalog, all, off));
  const added = needing.filter(
    (plugin) => !changes.pluginsOff.includes(plugin) && !changes.pluginsOn.includes(plugin),
  );
  return { ...changes, pluginsOff: [...changes.pluginsOff, ...new Set(added)] };
}
