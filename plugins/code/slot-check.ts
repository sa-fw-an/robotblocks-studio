import { readFraction } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import type { SlotShape } from './code-shape';
import type { ReadItem, ReadSlot } from './read-block';

// Whether a value has the slot type's kind, as the Program checks when it opens a project file.
// Plugins can't reach that check, so it is written here too. A plugin's own slot type has no check.
function hasSlotType(type: string, value: PlainValue): boolean {
  switch (type) {
    case 'number':
      return typeof value === 'number';
    case 'fraction':
      return (
        typeof value === 'number' ||
        (typeof value === 'string' && readFraction(value) !== undefined)
      );
    case 'text':
    case 'name':
      return typeof value === 'string';
    case 'yes-no':
      return typeof value === 'boolean';
    default:
      return true;
  }
}

// A plugged block fits when it gives its value as the program runs. A plain value block's slot
// holds only a value: it can't be empty, and the editor never shows a block plugged into it.
function fitsItem(slot: SlotShape, item: ReadItem, isPlainBlock: boolean): boolean {
  if ('block' in item) return !isPlainBlock;
  if (item.plain === null && !isPlainBlock) return true;
  return hasSlotType(slot.type, item.plain);
}

/** Whether a value read from code fits the slot. An empty slot, `null`, or a plugged block fits unless the block is a plain value block. */
export function fitsSlot(slot: SlotShape, value: ReadSlot, isPlainBlock: boolean): boolean {
  if (slot.many === true) {
    return 'list' in value && value.list.every((item) => fitsItem(slot, item, isPlainBlock));
  }
  if (!('list' in value)) return fitsItem(slot, value, isPlainBlock);
  // A list in a slot that doesn't grow is one plain value, so it may not hold a block.
  const plains = value.list.flatMap((item) => ('plain' in item ? [item.plain] : []));
  return plains.length === value.list.length && fitsItem(slot, { plain: plains }, isPlainBlock);
}
