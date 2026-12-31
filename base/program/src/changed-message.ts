import { ownField } from '@rbs/plugin-api';
import type { BlockId, Change, EditStep, Project } from '@rbs/plugin-api';
import { compareText } from './block-order';
import { isSameValue } from './same-value';

export type ChangeSource = EditStep['source'] | 'undo' | 'redo' | 'shared';

// What `program.changed` carries, so listeners redraw only what changed.
export type ChangedMessage = {
  label: string;
  source: ChangeSource;
  added: BlockId[];
  removed: BlockId[];
  changed: BlockId[];
};

function changedBlockId(change: Change): BlockId | undefined {
  switch (change.kind) {
    case 'setLink':
      return change.parent;
    case 'setSlot':
    case 'setCollapsed':
      return change.id;
    case 'addStack':
    case 'removeStack':
      return change.stack.top;
    case 'moveStack':
      return change.top;
    default:
      return undefined;
  }
}

function sortedIds(ids: Iterable<BlockId>): BlockId[] {
  return [...new Set(ids)].toSorted(compareText);
}

export function describeStep(step: EditStep, source: ChangeSource): ChangedMessage {
  const added = step.changes.flatMap((change) => (change.kind === 'addBlock' ? [change.id] : []));
  const removed = step.changes.flatMap((change) =>
    change.kind === 'removeBlock' ? [change.id] : [],
  );
  const addedOrRemoved = new Set([...added, ...removed]);
  const changed = step.changes.flatMap((change) => {
    const id = changedBlockId(change);
    return id === undefined || addedOrRemoved.has(id) ? [] : [id];
  });
  return {
    label: step.label,
    source,
    added: sortedIds(added),
    removed: sortedIds(removed),
    changed: sortedIds(changed),
  };
}

// Steps leave the blocks and stacks they don't touch as the same objects, so most are quick to compare.
function listChangedBlocks(before: Project, after: Project): BlockId[] {
  const stacksBefore = new Map(before.stacks.map((stack) => [stack.top, stack]));
  const moved = after.stacks.filter((stack) => !isSameValue(stack, stacksBefore.get(stack.top)));
  const edited = Object.keys(after.blocks).filter(
    (id) => !isSameValue(before.blocks[id], after.blocks[id]),
  );
  return [...edited, ...moved.map((stack) => stack.top)];
}

/** What changed between two versions of the project, after steps from other people came in. */
export function describeShared(before: Project, after: Project): ChangedMessage {
  const isIn = (project: Project, id: BlockId) => ownField(project.blocks, id) !== undefined;
  const added = Object.keys(after.blocks).filter((id) => !isIn(before, id));
  const removed = Object.keys(before.blocks).filter((id) => !isIn(after, id));
  const changed = listChangedBlocks(before, after).filter((id) => isIn(before, id));
  return {
    label: 'program.sharedChange',
    source: 'shared',
    added: sortedIds(added),
    removed: sortedIds(removed),
    changed: sortedIds(changed),
  };
}
