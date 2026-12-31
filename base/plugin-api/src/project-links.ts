import type { LinkPlace } from './edit-steps';
import { ownField } from './own-field';
import type { BlockId, Project, ProjectBlock } from './project';

/** The block another one hangs from, and the place on it where it hangs. */
export type ParentLink = { parent: BlockId; place: LinkPlace };

/** The block `first` and every block below it, following `next`; empty without a first block. */
export function listChain(project: Pick<Project, 'blocks'>, first: BlockId | undefined): BlockId[] {
  const chain: BlockId[] = [];
  for (let id = first; id !== undefined; id = project.blocks[id]?.next) chain.push(id);
  return chain;
}

/** Every block from `first` on, with its id, in the order they run: a block, the blocks in its mouths, then the block below. */
export function listBlocksFrom(
  project: Project,
  first: BlockId | undefined,
): { id: BlockId; block: ProjectBlock }[] {
  return listChain(project, first).flatMap((id) => {
    const block = project.blocks[id];
    if (block === undefined) return [];
    const inside = Object.values(block.inside ?? {});
    return [{ id, block }, ...inside.flatMap((mouthTop) => listBlocksFrom(project, mouthTop))];
  });
}

/** The block that hangs at a place on `block`, if one does. */
export function readLink(block: ProjectBlock, place: LinkPlace): BlockId | undefined {
  return place.kind === 'next' ? block.next : ownField(block.inside, place.mouth);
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
