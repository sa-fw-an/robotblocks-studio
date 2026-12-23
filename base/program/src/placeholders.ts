import { mouthsOf, pluginOfName } from '@rbs/plugin-api';
import type { BlockDefinition, Project, ProjectBlock } from '@rbs/plugin-api';
import type { ProgramSetup } from './program-setup';

// A plugin whose upgrade failed keeps its old saved version, so its blocks stay placeholders.
function listUpToDatePlugins(project: Project, setup: ProgramSetup): Set<string> {
  const savedVersions = new Map(project.plugins.map((plugin) => [plugin.name, plugin.version]));
  const upToDate = setup.plugins.filter((installed) => {
    const savedVersion = savedVersions.get(installed.name);
    return savedVersion === undefined || savedVersion >= installed.version;
  });
  return new Set(upToDate.map((plugin) => plugin.name));
}

/** Gives a block's definition, or undefined for a placeholder. */
export type DefinitionFinder = (block: ProjectBlock) => BlockDefinition | undefined;

/** Finds block definitions for many blocks of one project, looking up the plugin versions only once. */
export function makeDefinitionFinder(project: Project, setup: ProgramSetup): DefinitionFinder {
  const upToDatePlugins = listUpToDatePlugins(project, setup);
  return (block) => {
    const definition = setup.findBlock(block.name);
    if (definition === undefined) return undefined;
    if (!upToDatePlugins.has(pluginOfName(block.name))) return undefined;

    const mouths = mouthsOf(definition);
    const hasUnknownMouth = Object.keys(block.inside ?? {}).some(
      (mouth) => !mouths.includes(mouth),
    );
    return hasUnknownMouth ? undefined : definition;
  };
}

// Placeholder status is worked out, never saved, so the block's data stays exactly as it was.
export function findDefinition(
  project: Project,
  block: ProjectBlock,
  setup: ProgramSetup,
): BlockDefinition | undefined {
  return makeDefinitionFinder(project, setup)(block);
}
