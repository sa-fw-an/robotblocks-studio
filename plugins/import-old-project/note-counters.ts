import { placeholder } from './convert-blocks';
import { addBlock, docksOf, findBlock, ourId } from './conversion';
import type { SpecialRule } from './conversion';

// The old counters hold blocks; ours count an action by name, so only a lone "do action" inside comes over.
function countAction(ourName: string): SpecialRule {
  return (conversion, block) => {
    const [insideDock = null] = docksOf(block);
    const inside = findBlock(conversion, insideDock);
    const isLoneCall =
      inside?.name === 'nameddo' &&
      findBlock(conversion, inside.connections[1] ?? null) === undefined;
    if (!isLoneCall || typeof inside.value !== 'string')
      return placeholder(conversion, block, false);
    addBlock(conversion, ourId(block), { name: ourName, slots: { action: inside.value } });
    return { id: ourId(block), nextDock: null };
  };
}

/** The old "sum note values" and "note counter" values, as music's note values sum and note count. */
export const NOTE_COUNTER_SPECIALS: Readonly<Record<string, SpecialRule>> = {
  notecounter: countAction('music.note-values-sum'),
  notecounter2: countAction('music.note-count'),
};
