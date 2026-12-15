import { fitsSlotValue } from '@rbs/plugin-api';
import type { SlotShape } from './code-shape';
import type { ReadItem, ReadSlot } from './read-block';

// A plugged block fits when it gives its value as the program runs. A plain value block's slot
// holds only a value: it can't be empty, and the editor never shows a block plugged into it.
function fitsItem(slot: SlotShape, item: ReadItem, isPlainBlock: boolean): boolean {
  if ('block' in item) return !isPlainBlock;
  return fitsSlotValue(slot.definition, item.plain, !isPlainBlock);
}

/** Whether a value read from code fits the slot, by the same check opening a project file makes. An empty slot, `null`, or a plugged block fits unless the block is a plain value block. */
export function fitsSlot(slot: SlotShape, value: ReadSlot, isPlainBlock: boolean): boolean {
  if (slot.definition.many !== undefined) {
    return 'list' in value && value.list.every((item) => fitsItem(slot, item, isPlainBlock));
  }
  if (!('list' in value)) return fitsItem(slot, value, isPlainBlock);
  // A list in a slot that doesn't grow is one plain value, so it may not hold a block.
  const plains = value.list.flatMap((item) => ('plain' in item ? [item.plain] : []));
  return plains.length === value.list.length && fitsItem(slot, { plain: plains }, isPlainBlock);
}
