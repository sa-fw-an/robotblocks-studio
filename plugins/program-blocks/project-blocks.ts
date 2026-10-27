import { isList } from '@rbs/plugin-api';
import type {
  BlockCtx,
  BlockId,
  LinkPlace,
  Project,
  ProjectBlock,
  ProjectSlotValue,
  SlotDefinitions,
} from '@rbs/plugin-api';

// Blocks are found by id, never by place in the workspace (04 §11.5).
/** The slot every program block uses for a block's id, as `make-block` gives it. */
export const BLOCK_SLOTS = { block: { type: 'text', default: '' } } satisfies SlotDefinitions;

/** Where a block hangs: under its parent, or in one of its parent's mouths. */
export type ParentLink = { parent: BlockId; place: LinkPlace };

/** The block with this id. Stops the thread kindly if there is none. */
export function readBlock(ctx: BlockCtx, project: Project, id: BlockId): ProjectBlock {
  return project.blocks[id] ?? ctx.fail('noBlock', { block: id });
}

/** Where in the stack list this block is a stack's top, or -1 if it hangs somewhere. */
export function stackIndexOf(project: Project, id: BlockId): number {
  return project.stacks.findIndex((stack) => stack.top === id);
}

/** The block this one hangs from, and where. Undefined for a stack top or a plugged Value block. */
export function findParentLink(project: Project, id: BlockId): ParentLink | undefined {
  for (const [parent, block] of Object.entries(project.blocks)) {
    if (block.next === id) return { parent, place: { kind: 'next' } };
    const mouth = Object.keys(block.inside ?? {}).find((name) => block.inside?.[name] === id);
    if (mouth !== undefined) return { parent, place: { kind: 'mouth', mouth } };
  }
  return undefined;
}

function idsPluggedIn(saved: ProjectSlotValue): BlockId[] {
  if (typeof saved !== 'object' || saved === null || !('block' in saved)) return [];
  return typeof saved.block === 'string' ? [saved.block] : [];
}

function pluggedIds(block: ProjectBlock): BlockId[] {
  return Object.values(block.slots ?? {}).flatMap((saved) => {
    const items = isList(saved) ? saved : [saved];
    return items.flatMap(idsPluggedIn);
  });
}

/** This block and every block below it, inside it and plugged into it: what deleting it takes away. */
export function listBlocksFrom(project: Project, id: BlockId): BlockId[] {
  const found: BlockId[] = [];
  const waiting = [id];
  for (let next = waiting.pop(); next !== undefined; next = waiting.pop()) {
    const block = project.blocks[next];
    if (block === undefined) continue;
    found.push(next);
    const below = block.next === undefined ? [] : [block.next];
    waiting.push(...below, ...Object.values(block.inside ?? {}), ...pluggedIds(block));
  }
  return found;
}
