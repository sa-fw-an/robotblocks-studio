import { START_MOUTH } from '@rbs/plugin-api';
import type { BlockId, Project } from '@rbs/plugin-api';
import type { FoundBlock } from './services';

// Each block, then the blocks in its mouths, then the block under it: the order people read them in.
function walkChain(project: Project, first: BlockId | undefined, found: FoundBlock[]): void {
  let id = first;
  while (id !== undefined) {
    const block = project.blocks[id];
    if (block === undefined) return;
    found.push({ id, block });
    for (const mouthTop of Object.values(block.inside ?? {})) walkChain(project, mouthTop, found);
    id = block.next;
  }
}

/** Every block with one of these names, in reading order, skipping the stacks of the tool blocks, whose names are `toolBlocks`. */
export function listOutside(
  project: Project,
  names: readonly string[],
  toolBlocks: ReadonlySet<string>,
): FoundBlock[] {
  const found: FoundBlock[] = [];
  for (const { top } of project.stacks) {
    if (!toolBlocks.has(project.blocks[top]?.name ?? '')) walkChain(project, top, found);
  }
  return found.filter(({ block }) => names.includes(block.name));
}

/** Every block in the tool block's mouth, top to bottom, with the blocks inside them. */
export function listSetup(project: Project, toolBlock: BlockId | undefined): FoundBlock[] {
  if (toolBlock === undefined) return [];
  const found: FoundBlock[] = [];
  walkChain(project, project.blocks[toolBlock]?.inside?.[START_MOUTH], found);
  return found;
}
