import { mouthsOf, pluginOfName } from '@rbs/plugin-api';
import type { BlockDefinition, Project, ProjectBlock } from '@rbs/plugin-api';
import type { ProgramSetup } from './program-setup';

// A plugin whose upgrade failed keeps its old saved version, so its blocks stay placeholders.
function isPluginUpToDate(project: Project, pluginName: string, setup: ProgramSetup): boolean {
  const installed = setup.plugins.find((plugin) => plugin.name === pluginName);
  if (installed === undefined) return false;
  const saved = project.plugins.find((plugin) => plugin.name === pluginName);
  return saved === undefined || saved.version >= installed.version;
}

// Placeholder status is worked out, never saved, so the block's data stays exactly as it was.
export function findDefinition(
  project: Project,
  block: ProjectBlock,
  setup: ProgramSetup,
): BlockDefinition | undefined {
  const definition = setup.findBlock(block.name);
  if (definition === undefined) return undefined;
  if (!isPluginUpToDate(project, pluginOfName(block.name), setup)) return undefined;

  const mouths = mouthsOf(definition);
  const hasUnknownMouth = Object.keys(block.inside ?? {}).some((mouth) => !mouths.includes(mouth));
  return hasUnknownMouth ? undefined : definition;
}
