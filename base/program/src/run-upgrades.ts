import type { Project } from '@rbs/plugin-api';
import type { OpenProblem } from './open-report';
import type { InstalledPlugin } from './program-setup';

function stepsToRun(plugin: InstalledPlugin, savedVersion: number) {
  return plugin.upgrades
    .filter((step) => step.to > savedVersion && step.to <= plugin.version)
    .toSorted((first, second) => first.to - second.to);
}

// Runs on a copy, so a step that throws leaves the project as it was before this plugin (05 §13).
function upgradePlugin(
  project: Project,
  plugin: InstalledPlugin,
  savedVersion: number,
): Project | undefined {
  const copy = structuredClone(project);
  try {
    for (const step of stepsToRun(plugin, savedVersion)) step.run(copy);
  } catch {
    return undefined;
  }
  const entry = copy.plugins.find((saved) => saved.name === plugin.name);
  if (entry !== undefined) entry.version = plugin.version;
  return copy;
}

// Each plugin upgrades its own saved data, in load order, from its saved version up (05 §8.1).
export function runUpgrades(
  project: Project,
  plugins: readonly InstalledPlugin[],
): { project: Project; problems: OpenProblem[] } {
  let current = project;
  const problems: OpenProblem[] = [];
  for (const plugin of plugins) {
    const saved = current.plugins.find((entry) => entry.name === plugin.name);
    if (saved === undefined || saved.version === plugin.version) continue;
    if (saved.version > plugin.version) {
      problems.push({ kind: 'newerPlugin', plugin: plugin.name });
      continue;
    }
    const upgraded = upgradePlugin(current, plugin, saved.version);
    if (upgraded === undefined) problems.push({ kind: 'upgradeFailed', plugin: plugin.name });
    else current = upgraded;
  }
  return { project: current, problems };
}
