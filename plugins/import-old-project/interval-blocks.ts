import { isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { convertByRule, convertChain, placeholder, slotValue } from './convert-blocks';
import { addBlock, docksOf, findBlock, ourId } from './conversion';
import type { Conversion, Made, SpecialRule } from './conversion';
import type { OldBlock } from './old-block';
import { asText, intervalRatio } from './old-values';
import { readPitchPair } from './pitch-blocks';

// "Doubly" before an augmented interval adds a semitone, before a diminished one takes one away,
// and leaves any other interval name as it is; before any other value it doubles it.
function doubly(conversion: Conversion, block: OldBlock): Made {
  const [intervalDock = null] = docksOf(block);
  const interval = findBlock(conversion, intervalDock);
  const name = interval?.name === 'intervalname' ? asText(interval.value) : '';
  const isAugmented = name.startsWith('a');
  if (name === '') return convertByRule(conversion, block, false);
  if (!isAugmented && !name.startsWith('d')) {
    const value = slotValue(conversion, intervalDock, '');
    return { id: isPlainObject(value) ? asText(value.block) : undefined, nextDock: null };
  }
  addBlock(conversion, ourId(block), {
    name: isAugmented ? 'logic.plus' : 'logic.minus',
    slots: { left: slotValue(conversion, intervalDock, '') ?? 0, right: 1 },
  });
  return { id: ourId(block), nextDock: null };
}

// An interval name plugged into the old ratio interval plays its pure ratio, like 3/2 for a perfect 5.
function ratioInterval(conversion: Conversion, block: OldBlock): Made {
  const [ratioDock = null, insideDock = null, nextDock = null] = docksOf(block);
  const interval = findBlock(conversion, ratioDock);
  if (interval?.name !== 'intervalname') return convertByRule(conversion, block, true);
  const ratio = intervalRatio(asText(interval.value));
  const inside = convertChain(conversion, insideDock);
  addBlock(conversion, ourId(block), {
    name: 'music.ratio-interval',
    slots: { ratio },
    inside: inside === undefined ? {} : { do: inside },
  });
  return { id: ourId(block), nextDock };
}

// The old invert takes a pitch as a name and an octave, then even, odd or scalar.
function invert(conversion: Conversion, block: OldBlock): Made {
  const [nameDock = null, octaveDock = null, styleDock = null, insideDock = null, nextDock = null] =
    docksOf(block);
  const pitch = readPitchPair(conversion, nameDock, octaveDock);
  if (pitch === undefined) return placeholder(conversion, block, true);
  const slots: Record<string, PlainValue> = { pitch };
  const style = slotValue(conversion, styleDock, '');
  if (style !== undefined) slots.style = style;
  const inside = convertChain(conversion, insideDock);
  addBlock(conversion, ourId(block), {
    name: 'music.invert',
    slots,
    inside: inside === undefined ? {} : { do: inside },
  });
  return { id: ourId(block), nextDock };
}

/** The interval blocks that need more than a plain rule, by old block name. */
export const INTERVAL_SPECIALS: Readonly<Record<string, SpecialRule>> = {
  doubly,
  ratiointerval: ratioInterval,
  invert1: invert,
};
