import type { LinkPlace } from './edit-steps';
import type { BlockId, Project } from './project';

/** The block another one hangs from, and the place on it where it hangs. */
export type ParentLink = { parent: BlockId; place: LinkPlace };

/** The block `first` and every block below it, following `next`; empty without a first block. */
export function listChain(project: Pick<Project, 'blocks'>, first: BlockId | undefined): BlockId[] {
  const chain: BlockId[] = [];
  for (let id = first; id !== undefined; id = project.blocks[id]?.next) chain.push(id);
  return chain;
}

/** The block this one hangs from by `next` or a mouth, and where; undefined for a stack top or a plugged block. */
export function findParentLink(project: Project, id: BlockId): ParentLink | undefined {
  for (const [parent, block] of Object.entries(project.blocks)) {
    if (block.next === id) return { parent, place: { kind: 'next' } };
    const mouth = Object.keys(block.inside ?? {}).find((name) => block.inside?.[name] === id);
    if (mouth !== undefined) return { parent, place: { kind: 'mouth', mouth } };
  }
  return undefined;
}
