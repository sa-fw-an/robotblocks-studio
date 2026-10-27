import type { BlockId, LinkPlace, Project, ProjectBlock } from '@rbs/plugin-api';

/** One block in a mouth, with the link that holds it: its parent and where it hangs. */
export type ChainLink = { id: BlockId; block: ProjectBlock; parent: BlockId; place: LinkPlace };

const MOUTH: LinkPlace = { kind: 'mouth', mouth: 'do' };
const NEXT: LinkPlace = { kind: 'next' };

/** The blocks straight inside a Start block's mouth, top to bottom. Blocks inside those are left out. */
export function listMouth(project: Project, top: BlockId): ChainLink[] {
  const links: ChainLink[] = [];
  let parent = top;
  let place = MOUTH;
  let id = project.blocks[top]?.inside?.do;
  while (id !== undefined) {
    const block = project.blocks[id];
    if (block === undefined) break;
    links.push({ id, block, parent, place });
    parent = id;
    place = NEXT;
    id = block.next;
  }
  return links;
}

/** The tops of every stack that starts with a block of this full name, in stack order. */
export function findStackTops(project: Project, blockName: string): BlockId[] {
  return project.stacks
    .map((stack) => stack.top)
    .filter((top) => project.blocks[top]?.name === blockName);
}
