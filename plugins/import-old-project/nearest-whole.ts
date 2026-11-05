import { convertByRule } from './convert-blocks';
import { addBlock, ourId } from './conversion';
import type { Conversion, Made } from './conversion';
import type { OldBlock } from './old-block';

const HALF = 0.5;

// Only a negative half, like -2.5, comes out different: -2 here, -3 in the old app.
/** The old int rounds to the nearest whole number, so it becomes our round-down of the value plus a half. */
export function roundToNearest(conversion: Conversion, block: OldBlock): Made {
  const made = convertByRule(conversion, block, false);
  const slots = conversion.blocks[ourId(block)]?.slots;
  const value = slots?.value;
  if (slots === undefined || value === undefined) return made;
  addBlock(conversion, ourId(block, 'h'), {
    name: 'logic.plus',
    slots: { left: value, right: HALF },
  });
  slots.value = { block: ourId(block, 'h') };
  return made;
}
