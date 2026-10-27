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

/** Every block in the tool block's mouth, top to bottom, with the blocks inside them (04 §11.4). */
export function listSetup(project: Project, toolBlock: BlockId | undefined): FoundBlock[] {
  if (toolBlock === undefined) return [];
  const found: FoundBlock[] = [];
  walkChain(project, project.blocks[toolBlock]?.inside?.[START_MOUTH], found);
  return found;
}
