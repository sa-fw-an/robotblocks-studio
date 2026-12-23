import type { BlockId, Position } from '@rbs/plugin-api';
import type { BlockBox, StackLayout } from './layout-types';

/** A block's box, and the stack it is drawn in. */
export type FoundBox = { box: BlockBox; stack: StackLayout };

// One index per layouts list, made the first time it is asked. A new edit makes a new list.
const indexes = new WeakMap<readonly StackLayout[], Map<BlockId, FoundBox>>();

function indexBoxes(layouts: readonly StackLayout[]): Map<BlockId, FoundBox> {
  const found = new Map<BlockId, FoundBox>();
  for (const stack of layouts) {
    for (const box of stack.boxes) found.set(box.id, { box, stack });
  }
  return found;
}

/** Finds a block's box and its stack in the layouts, or undefined when the block is not laid out. */
export function findBox(layouts: readonly StackLayout[], block: BlockId): FoundBox | undefined {
  let index = indexes.get(layouts);
  if (index === undefined) {
    index = indexBoxes(layouts);
    indexes.set(layouts, index);
  }
  return index.get(block);
}

/** Where a drawn block's top-left corner is in the world. Undefined for one that is gone, or that a collapsed block hides. */
export function findBlockPlace(
  layouts: readonly StackLayout[],
  block: BlockId,
): Position | undefined {
  const found = findBox(layouts, block);
  if (found === undefined) return undefined;
  return { x: found.stack.x + found.box.x, y: found.stack.y + found.box.y };
}
