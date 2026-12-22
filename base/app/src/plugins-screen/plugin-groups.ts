import type { PluginGroup, PluginInfo } from '@rbs/plugin-api';

/** A heading plugins are listed under. A plugin with no group goes under `other`. */
export type GroupName = PluginGroup | 'other';

// The headings in the order every list of plugins shows them.
const GROUP_ORDER: readonly GroupName[] = ['blocks', 'tools', 'files', 'app', 'other'];

/** Sorts a list under the plugin groups' headings, by each entry's plugin. A group with nothing in it is left out. */
export function inPluginGroups<Entry>(
  entries: readonly Entry[],
  infoOf: (entry: Entry) => PluginInfo,
): { group: GroupName; entries: Entry[] }[] {
  return GROUP_ORDER.map((group) => ({
    group,
    entries: entries.filter((entry) => (infoOf(entry).group ?? 'other') === group),
  })).filter((shown) => shown.entries.length > 0);
}
