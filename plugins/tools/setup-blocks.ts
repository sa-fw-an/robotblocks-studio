import { START_MOUTH, listBlocksFrom } from '@rbs/plugin-api';
import type { BlockId, Project } from '@rbs/plugin-api';
import type { FoundBlock } from './services';

/** Every block with one of these names, in reading order, skipping the stacks of the tool blocks, whose names are `toolBlocks`. */
export function listOutside(
  project: Project,
  names: readonly string[],
  toolBlocks: ReadonlySet<string>,
): FoundBlock[] {
  return project.stacks
    .filter(({ top }) => !toolBlocks.has(project.blocks[top]?.name ?? ''))
    .flatMap(({ top }) => listBlocksFrom(project, top))
    .filter(({ block }) => names.includes(block.name));
}

/** Every block in the tool block's mouth, top to bottom, with the blocks inside them. */
export function listSetup(project: Project, toolBlock: BlockId | undefined): FoundBlock[] {
  if (toolBlock === undefined) return [];
  return listBlocksFrom(project, project.blocks[toolBlock]?.inside?.[START_MOUTH]);
}
