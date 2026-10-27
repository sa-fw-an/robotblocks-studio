import { addBlock, docksOf, ourId, placeholder, slotValue } from './conversion.ts';
import type { Conversion, Made } from './conversion.ts';
import type { Plain, V3Block } from './read-v3-file.ts';

// v3 connects blocks by dock number. Its examples only connect notes made by make block,
// whose docks are: 1 the note value, 2 inside, 3 below. -1 is always the dock below.
const NOTE_DOCK_PLACES = new Map<Plain, string>([
  [2, 'do'],
  [3, 'next'],
  [-1, 'next'],
]);

function fillSlot(slots: Record<string, Plain>, slot: string, value: Plain | undefined): void {
  if (value !== undefined) slots[slot] = value;
}

/** v3's make block: a name, then any number of inputs. It is a value: it gives back the new block. */
export function makeBlock(conversion: Conversion, block: V3Block): Made {
  const [nameDock = null, ...inputDocks] = docksOf(block);
  const inputs = inputDocks
    .map((dock) => slotValue(conversion, dock, ''))
    .filter((input) => input !== undefined);
  const slots: Record<string, Plain> = { inputs };
  fillSlot(slots, 'name', slotValue(conversion, nameDock, ''));
  addBlock(conversion, ourId(block), { name: 'program-blocks.make-block', slots });
  return { id: ourId(block), nextDock: null };
}

/** v3's connect blocks: the parent, the dock number, the child, then the next block. */
export function connectBlocks(conversion: Conversion, block: V3Block): Made {
  const [parentDock = null, numberDock = null, childDock = null, nextDock = null] = docksOf(block);
  const place = NOTE_DOCK_PLACES.get(slotValue(conversion, numberDock, '') ?? null);
  if (place === undefined) return placeholder(conversion, block, true);
  const slots: Record<string, Plain> = { place };
  fillSlot(slots, 'parent', slotValue(conversion, parentDock, ''));
  fillSlot(slots, 'child', slotValue(conversion, childDock, ''));
  addBlock(conversion, ourId(block), { name: 'program-blocks.connect-block', slots });
  return { id: ourId(block), nextDock };
}
