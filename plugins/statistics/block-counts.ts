import type { Project } from '@rbs/plugin-api';

/** One bar of the chart: a plugin, its title in the language shown, and how many of its blocks the project holds. */
export type PluginBar = { plugin: string; title: string; count: number };

// A block's full name starts with its plugin's name: `music.note` belongs to `music` (03 §4.2).
function pluginOf(blockName: string): string {
  return blockName.split('.')[0] ?? blockName;
}

/** How many blocks of each plugin the project holds, most first; plugins with the same count go A to Z by title. */
export function countBlocksByPlugin(
  project: Project,
  titleOf: (plugin: string) => string,
): PluginBar[] {
  const counts = new Map<string, number>();
  for (const block of Object.values(project.blocks)) {
    const plugin = pluginOf(block.name);
    counts.set(plugin, (counts.get(plugin) ?? 0) + 1);
  }
  const bars = [...counts].map(([plugin, count]) => ({ plugin, title: titleOf(plugin), count }));
  return bars.toSorted(
    (first, second) => second.count - first.count || first.title.localeCompare(second.title),
  );
}
