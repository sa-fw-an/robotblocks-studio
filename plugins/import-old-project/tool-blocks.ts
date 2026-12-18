import type { PlainValue } from '@rbs/plugin-api';
import { TOOL_STARTS } from './block-kinds';
import { convertChain, slotValue } from './convert-blocks';
import { addBlock, docksOf, findBlock, ourId } from './conversion';
import type { Conversion, Made, SpecialRule } from './conversion';
import type { OldBlock } from './old-block';
import { readPitchPair } from './pitch-blocks';

// The pitch block first inside the old temperament block, as our pitch, and the dock below it.
function startingPitch(conversion: Conversion, insideDock: number | null) {
  const first = findBlock(conversion, insideDock);
  if (first?.name !== 'pitch') return { base: undefined, restDock: insideDock };
  const [nameDock = null, octaveDock = null, belowDock = null] = docksOf(first);
  const base = readPitchPair(conversion, nameDock, octaveDock);
  return { base, restDock: base === undefined ? insideDock : belowDock };
}

// The old temperament block names its temperament, and the pitch block first inside it gives the
// pitch it starts from. Our Temperament tool reads both from a set temperament block inside it.
function temperament(conversion: Conversion, block: OldBlock): Made {
  const [nameDock = null, insideDock = null, nextDock = null] = docksOf(block);
  const { base, restDock } = startingPitch(conversion, insideDock);
  const slots: Record<string, PlainValue> = {
    temperament: slotValue(conversion, nameDock, '') ?? 'equal',
    ...(base !== undefined && { base }),
  };
  const rest = convertChain(conversion, restDock);
  const setTemperament = ourId(block, 't');
  addBlock(conversion, setTemperament, {
    name: 'music.set-temperament',
    slots,
    ...(rest !== undefined && { next: rest }),
  });
  addBlock(conversion, ourId(block), {
    name: 'temperament.temperament',
    inside: { do: setTemperament },
  });
  return { id: ourId(block), nextDock };
}

/** The tool blocks that need more than a plain rule, by old block name. */
export const TOOL_SPECIALS: Readonly<Record<string, SpecialRule>> = { temperament };

function unlink(conversion: Conversion, id: string): void {
  for (const parent of Object.values(conversion.blocks)) {
    if (parent.next === id) delete parent.next;
    if (parent.inside === undefined) continue;
    const mouths = Object.entries(parent.inside).filter(([, first]) => first !== id);
    parent.inside = Object.fromEntries(mouths);
    if (mouths.length === 0) delete parent.inside;
  }
}

/** The old app ran a tool block wherever it sat, even inside a stack. Ours is a Start, so it is
 * taken out to start its own stack, where the old block was. */
export function liftToolStarts(conversion: Conversion): void {
  const tops = new Set(conversion.stacks.map((stack) => stack.top));
  for (const oldBlock of conversion.oldBlocks.values()) {
    const id = ourId(oldBlock);
    const name = conversion.blocks[id]?.name ?? '';
    if (!TOOL_STARTS.has(name) || tops.has(id)) continue;
    unlink(conversion, id);
    conversion.stacks.push({ top: id, x: oldBlock.x, y: oldBlock.y });
  }
}
