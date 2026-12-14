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

// A plugged block always fits; it gives its value when the program runs.
function fitsItem(slot: SlotShape, item: ReadItem, canBeEmpty: boolean): boolean {
  if ('block' in item) return true;
  if (item.plain === null && canBeEmpty) return true;
  return hasSlotType(slot.type, item.plain);
}

/** Whether a value read from code fits the slot. An empty slot, `null`, fits unless the block is a plain value block. */
export function fitsSlot(slot: SlotShape, value: ReadSlot, canBeEmpty: boolean): boolean {
  if (slot.many === true) {
    return 'list' in value && value.list.every((item) => fitsItem(slot, item, canBeEmpty));
  }
  if (!('list' in value)) return fitsItem(slot, value, canBeEmpty);
  // A list in a slot that doesn't grow is one plain value, so it may not hold a block.
  const plains = value.list.flatMap((item) => ('plain' in item ? [item.plain] : []));
  return plains.length === value.list.length && fitsItem(slot, { plain: plains }, canBeEmpty);
}
