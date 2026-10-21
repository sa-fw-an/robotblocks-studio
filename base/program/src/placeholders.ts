import type { BlockDefinition, Project, ProjectBlock } from '@rbs/plugin-api';
import type { ProgramSetup } from './program-setup';

export function pluginNameOf(fullName: string): string {
  const dot = fullName.indexOf('.');
  return dot === -1 ? fullName : fullName.slice(0, dot);
}

export function mouthNamesOf(definition: BlockDefinition): readonly string[] {
  switch (definition.shape) {
    case 'holder':
      return definition.mouths;
    case 'start':
      return ['do'];
    case 'end':
      return definition.mouths ?? [];
    default:
      return [];
  }
}

// A plugin whose upgrade failed keeps its old saved version, so its blocks stay placeholders (05 §13).
function isPluginUpToDate(project: Project, pluginName: string, setup: ProgramSetup): boolean {
  const installed = setup.plugins.find((plugin) => plugin.name === pluginName);
  if (installed === undefined) return false;
  const saved = project.plugins.find((plugin) => plugin.name === pluginName);
  return saved === undefined || saved.version >= installed.version;
}

// Placeholder status is worked out, never saved, so the block's data stays exactly as it was (05 §9.2).
export function findDefinition(
  project: Project,
  block: ProjectBlock,
  setup: ProgramSetup,
): BlockDefinition | undefined {
  const definition = setup.findBlock(block.name);
  if (definition === undefined) return undefined;
  if (!isPluginUpToDate(project, pluginNameOf(block.name), setup)) return undefined;

  const mouths = mouthNamesOf(definition);
  const hasUnknownMouth = Object.keys(block.inside ?? {}).some((mouth) => !mouths.includes(mouth));
  return hasUnknownMouth ? undefined : definition;
}
