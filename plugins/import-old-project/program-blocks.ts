import type { PlainValue } from '@rbs/plugin-api';
import { placeholder, slotValue } from './convert-blocks';
import { addBlock, docksOf, ourId } from './conversion';
import type { Conversion, Made } from './conversion';
import type { OldBlock } from './old-block';

// The old app connects blocks by dock number. Its projects only connect notes made by make block,
// whose docks are: 1 the note value, 2 inside, 3 below. -1 is always the dock below.
const NOTE_DOCK_PLACES = new Map<PlainValue, string>([
  [2, 'do'],
  [3, 'next'],
  [-1, 'next'],
]);

function fillSlot(slots: Record<string, PlainValue>, slot: string, value: PlainValue | undefined) {
  if (value !== undefined) slots[slot] = value;
}

/** The old make block: a name, then any number of inputs. It is a value: it gives back the new block. */
export function makeBlock(conversion: Conversion, block: OldBlock): Made {
  const [nameDock = null, ...inputDocks] = docksOf(block);
  const inputs = inputDocks
    .map((dock) => slotValue(conversion, dock, ''))
    .filter((input) => input !== undefined);
  const slots: Record<string, PlainValue> = { inputs };
  fillSlot(slots, 'name', slotValue(conversion, nameDock, ''));
  addBlock(conversion, ourId(block), { name: 'program-blocks.make-block', slots });
  return { id: ourId(block), nextDock: null };
}

/** The old connect blocks: the parent, the dock number, the child, then the next block. */
export function connectBlocks(conversion: Conversion, block: OldBlock): Made {
  const [parentDock = null, numberDock = null, childDock = null, nextDock = null] = docksOf(block);
  const place = NOTE_DOCK_PLACES.get(slotValue(conversion, numberDock, '') ?? null);
  if (place === undefined) return placeholder(conversion, block, true);
  const slots: Record<string, PlainValue> = { place };
  fillSlot(slots, 'parent', slotValue(conversion, parentDock, ''));
  fillSlot(slots, 'child', slotValue(conversion, childDock, ''));
  addBlock(conversion, ourId(block), { name: 'program-blocks.connect-block', slots });
  return { id: ourId(block), nextDock };
}
