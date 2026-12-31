import { fitsSlotValue } from '@rbs/plugin-api';
import type { CodeShape, SlotShape } from './code-shape';
import type { ReadItem, ReadSlot } from './read-block';

// As in the editor, nothing plugs into a Start or a plain value block, and a plain value block's slot can't be empty.
function fitsItem(slot: SlotShape, item: ReadItem, shape: CodeShape): boolean {
  if ('block' in item) return !shape.isPlain && !shape.isStart;
  return fitsSlotValue(slot.definition, item.plain, !shape.isPlain);
}

/** Whether a value read from code fits the slot, by the same check opening a project file makes. `shape` is the block's own. */
export function fitsSlot(slot: SlotShape, value: ReadSlot, shape: CodeShape): boolean {
  if (slot.definition.many !== undefined) {
    return 'list' in value && value.list.every((item) => fitsItem(slot, item, shape));
  }
  if (!('list' in value)) return fitsItem(slot, value, shape);
  // A list in a slot that doesn't grow is one plain value, so it may not hold a block.
  const plains = value.list.flatMap((item) => ('plain' in item ? [item.plain] : []));
  return plains.length === value.list.length && fitsItem(slot, { plain: plains }, shape);
}
