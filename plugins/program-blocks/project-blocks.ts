import { findParentLink, isList, pluggedBlockId } from '@rbs/plugin-api';
import type {
  BlockCtx,
  BlockId,
  Change,
  Project,
  ProjectBlock,
  ProjectSlotValue,
  SlotDefinitions,
} from '@rbs/plugin-api';

/** The slot every program block uses for a block's id, as `make-block` gives it. */
export const BLOCK_SLOTS = { block: { type: 'text', default: '' } } satisfies SlotDefinitions;

/** The block with this id. Stops the thread kindly if there is none. */
export function readBlock(ctx: BlockCtx, project: Project, id: BlockId): ProjectBlock {
  return project.blocks[id] ?? ctx.fail('noBlock', { block: id });
}

/** Where in the stack list this block is a stack's top, or -1 if it hangs somewhere. */
export function stackIndexOf(project: Project, id: BlockId): number {
  return project.stacks.findIndex((stack) => stack.top === id);
}

/** The blocks plugged into a slot: none, one, or one for each item of a list. */
export function idsPluggedInto(saved: ProjectSlotValue): BlockId[] {
  const items = isList(saved) ? saved : [saved];
  return items.flatMap((item) => pluggedBlockId(item) ?? []);
}

/** This block, then every block plugged into it, inside it and below it, in reading order. */
export function listBlocksFrom(project: Project, id: BlockId): BlockId[] {
  const found: BlockId[] = [];
  const waiting = [id];
  for (let next = waiting.pop(); next !== undefined; next = waiting.pop()) {
    const block = project.blocks[next];
    if (block === undefined) continue;
    found.push(next);
    const plugged = Object.values(block.slots ?? {}).flatMap(idsPluggedInto);
    const below = block.next === undefined ? [] : [block.next];
    // The last one added is looked at first, so they go in backwards.
    waiting.push(...[...plugged, ...Object.values(block.inside ?? {}), ...below].toReversed());
  }
  return found;
}

// An empty slot is saved as null, as when a block is pulled out of it by hand.
function emptySlot(saved: ProjectSlotValue, id: BlockId): ProjectSlotValue {
  if (!isList(saved)) return null;
  return saved.map((item) => (pluggedBlockId(item) === id ? null : item));
}

function unplugChanges(project: Project, id: BlockId): Change[] {
  return Object.entries(project.blocks).flatMap(([parent, block]) =>
    Object.entries(block.slots ?? {})
      .filter(([, saved]) => idsPluggedInto(saved).includes(id))
      .map(([slot, saved]) => ({
        kind: 'setSlot',
        id: parent,
        slot,
        before: saved,
        after: emptySlot(saved, id),
      })),
  );
}

/** The changes that take a block, with what hangs below it, out of its place: a stack, a block above or around it, or a slot. */
export function takeOutChanges(project: Project, id: BlockId): Change[] {
  const index = stackIndexOf(project, id);
  const stack = project.stacks[index];
  if (stack !== undefined) return [{ kind: 'removeStack', index, stack }];
  const link = findParentLink(project, id);
  if (link === undefined) return unplugChanges(project, id);
  return [{ kind: 'setLink', parent: link.parent, place: link.place, before: id }];
}
