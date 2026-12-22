import { findParentLink, isList, listChain, pluggedBlockId } from '@rbs/plugin-api';
import type {
  BlockId,
  Change,
  EditStep,
  PlainValue,
  Project,
  ProjectBlock,
  ProjectSlotValue,
} from '@rbs/plugin-api';
import { addStackStep } from './new-stack';
import type { WriteAgain, WrittenBlocks } from './services';

/** The ids a tool kept of blocks it wrote, while they all still stand one under another; else none. */
export function stillMade(project: Project, kept: PlainValue | undefined): BlockId[] {
  if (!isList(kept)) return [];
  const made = kept.filter((id) => typeof id === 'string');
  const isInPlace = made.every((id, index) => {
    const next = made[index + 1];
    const block = project.blocks[id];
    return block !== undefined && (next === undefined || block.next === next);
  });
  return isInPlace ? made : [];
}

function pluggedBlocks(value: ProjectSlotValue): BlockId[] {
  const id = pluggedBlockId(value);
  if (id !== undefined) return [id];
  return isList(value) ? value.flatMap(pluggedBlocks) : [];
}

// The block, the blocks plugged into it and the blocks in its mouths, but not the blocks below it.
function listWithin(project: Project, id: BlockId): BlockId[] {
  const block = project.blocks[id];
  const plugged = Object.values(block?.slots ?? {}).flatMap(pluggedBlocks);
  const inside = Object.values(block?.inside ?? {}).flatMap((top) => listChain(project, top));
  return [id, ...[...plugged, ...inside].flatMap((each) => listWithin(project, each))];
}

// The new blocks stand where the old ones stood: under the same block, or at the top of the same stack.
function linkChanges(project: Project, oldTop: BlockId, newTop: BlockId): Change[] {
  const link = findParentLink(project, oldTop);
  if (link !== undefined) return [{ kind: 'setLink', ...link, before: oldTop, after: newTop }];
  const index = project.stacks.findIndex((stack) => stack.top === oldTop);
  const stack = project.stacks[index];
  if (stack === undefined) return [];
  return [
    { kind: 'removeStack', index, stack },
    { kind: 'addStack', index, stack: { ...stack, top: newTop } },
  ];
}

function removeChanges(project: Project, made: readonly BlockId[]): Change[] {
  return made
    .flatMap((id) => listWithin(project, id))
    .flatMap((id) => {
      const block = project.blocks[id];
      return block === undefined ? [] : [{ kind: 'removeBlock', id, block }];
    });
}

// The added chain's blocks, the last one now followed by whatever stood below the old ones.
function addChanges(added: EditStep, ids: readonly BlockId[], below: BlockId | undefined) {
  return added.changes.flatMap((change): Change[] => {
    if (change.kind !== 'addBlock') return [];
    if (change.id !== ids.at(-1) || below === undefined) return [change];
    return [{ ...change, block: { ...change.block, next: below } }];
  });
}

/** One edit step that writes the blocks over the ones the tool made before, or as a new stack when those are gone. */
export function writeAgainStep(project: Project, write: WriteAgain): WrittenBlocks {
  const added = addStackStep(project, write.blocks, write.label, write.toolBlock);
  const blocks: Record<BlockId, ProjectBlock> = {};
  for (const change of added.changes)
    if (change.kind === 'addBlock') blocks[change.id] = change.block;
  const ids = listChain({ blocks }, added.focus[0]);
  const old = stillMade(project, [...write.made]);
  const [oldTop, newTop, oldLast] = [old[0], ids[0], old.at(-1)];
  if (oldTop === undefined || newTop === undefined || oldLast === undefined) {
    return { step: added, made: ids };
  }
  const changes = [
    ...addChanges(added, ids, project.blocks[oldLast]?.next),
    ...linkChanges(project, oldTop, newTop),
    ...removeChanges(project, old),
  ];
  return { step: { ...added, changes }, made: ids };
}
