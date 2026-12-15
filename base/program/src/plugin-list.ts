import { pluginOfName } from '@rbs/plugin-api';
import type { Project, ProjectPlugin } from '@rbs/plugin-api';
import { compareText } from './block-order';
import type { InstalledPlugin } from './program-setup';

const BASE_SETTINGS_OWNER = 'app'; // the base's own settings are under `app`

function usedPluginNames(project: Project): string[] {
  const names = new Set([
    ...Object.values(project.blocks).map((block) => pluginOfName(block.name)),
    ...Object.keys(project.settings).filter((owner) => owner !== BASE_SETTINGS_OWNER),
    ...Object.keys(project.pluginData),
  ]);
  return [...names].toSorted(compareText);
}

// Saved entries stay as they are, so a missing or newer plugin keeps its version.
export function listProjectPlugins(
  project: Project,
  installed: readonly InstalledPlugin[],
): ProjectPlugin[] {
  const listed = project.plugins.map((entry) => ({ ...entry }));
  for (const name of usedPluginNames(project)) {
    if (listed.some((entry) => entry.name === name)) continue;
    const plugin = installed.find((candidate) => candidate.name === name);
    if (plugin !== undefined) listed.push({ name, version: plugin.version });
  }
  return listed;
}
