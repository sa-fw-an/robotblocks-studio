import type { BlockId, Change, EditStep } from '@rbs/plugin-api';
import { compareText } from './block-order';

export type ChangeSource = EditStep['source'] | 'undo' | 'redo';

// What `program.changed` carries, so listeners redraw only what changed (05 §5).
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
  const changed = step.changes.flatMap((change) => {
    const id = changedBlockId(change);
    return id === undefined || added.includes(id) || removed.includes(id) ? [] : [id];
  });
  return {
    label: step.label,
    source,
    added: sortedIds(added),
    removed: sortedIds(removed),
    changed: sortedIds(changed),
  };
}
