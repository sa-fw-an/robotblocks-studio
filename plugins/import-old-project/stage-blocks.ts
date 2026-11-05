import type { PlainValue } from '@rbs/plugin-api';
import type { BlockRule } from './block-rule';
import { applyRule, convertChain, placeholder, slotValue } from './convert-blocks';
import { addBlock, docksOf, findBlock, ourId } from './conversion';
import type { Conversion, Made, SpecialRule } from './conversion';
import { lookUp } from './look-up';
import type { OldBlock } from './old-block';
import { asText } from './old-values';

// The old grids that ours has, by the name the old grid block holds.
const GRIDS: Record<string, string> = {
  Cartesian: 'cartesian',
  polar: 'polar',
  'Cartesian/Polar': 'cartesian-polar',
  none: 'none',
};
// The old staff grids, which music's show-staff draws here, by the name the old grid block holds.
const STAFFS: Record<string, string> = {
  treble: 'treble',
  'grand staff': 'grand',
  'mezzo-soprano': 'mezzo-soprano',
  alto: 'alto',
  tenor: 'tenor',
  bass: 'bass',
};
// White and black in the old set colour make the pen white or black, as a colour our set colour reads.
const PEN_COLORS: Record<string, PlainValue> = {
  white: { hue: 0, shade: 100, grey: 0 },
  black: { hue: 0, shade: 0, grey: 0 },
};

// Printing anything but a grid is a plain print. The old set colour also resets shade and grey,
// as our set colour does with a number, so a pen made black by shade 0 gets its colour back.
const PRINT_RULE: BlockRule = { name: 'logic.print', slots: ['value'] };
const SET_COLOR_RULE: BlockRule = { name: 'turtle.set-color', slots: ['color'] };

// The old background with hue, shade and grey numbers fills the stage with that colour.
function fillScreen(conversion: Conversion, block: OldBlock): Made {
  const docks = docksOf(block);
  const [hue, shade, grey] = docks.slice(0, 3).map((dock) => slotValue(conversion, dock, ''));
  if (typeof hue !== 'number' || typeof shade !== 'number' || typeof grey !== 'number') {
    return placeholder(conversion, block, true);
  }
  addBlock(conversion, ourId(block), {
    name: 'stage.set-background',
    slots: { color: { hue, shade, grey } },
  });
  return { id: ourId(block), nextDock: docks[3] ?? null };
}

// The old background fills the stage with the turtle's whole pen colour. Our colour slot reads
// text like "70, 50, 100" as hue, shade and grey, so plus blocks join the pen's three numbers.
function backgroundFromPen(conversion: Conversion, block: OldBlock): Made {
  addBlock(conversion, ourId(block, 'h'), { name: 'turtle.color' });
  addBlock(conversion, ourId(block, 's'), { name: 'turtle.shade' });
  addBlock(conversion, ourId(block, 'g'), { name: 'turtle.grey' });
  const parts = [', ', { block: ourId(block, 's') }, ', ', { block: ourId(block, 'g') }];
  let joined: PlainValue = { block: ourId(block, 'h') };
  parts.forEach((part, index) => {
    const id = ourId(block, `j${String(index)}`);
    addBlock(conversion, id, { name: 'logic.plus', slots: { left: joined, right: part } });
    joined = { block: id };
  });
  addBlock(conversion, ourId(block), { name: 'stage.set-background', slots: { color: joined } });
  return { id: ourId(block), nextDock: docksOf(block)[0] ?? null };
}

// The end fill below a begin fill in the same stack, if there is one. A broken file may loop, so each block is looked at once.
function findEndFill(conversion: Conversion, beginFill: OldBlock): OldBlock | undefined {
  const seen = new Set<OldBlock>([beginFill]);
  let block = findBlock(conversion, beginFill.connections.at(-1) ?? null);
  while (block !== undefined && !seen.has(block)) {
    if (block.name === 'endfill') return block;
    if (block.name === 'beginfill') return undefined;
    seen.add(block);
    block = findBlock(conversion, block.connections.at(-1) ?? null);
  }
  return undefined;
}

// The old begin fill … end fill becomes our fill Holder, with the blocks between them inside.
function beginFill(conversion: Conversion, block: OldBlock): Made {
  const endFill = findEndFill(conversion, block);
  if (endFill === undefined) return placeholder(conversion, block, true);
  conversion.converted.add(endFill.id);
  const inside = convertChain(conversion, docksOf(block)[0] ?? null);
  addBlock(conversion, ourId(block), {
    name: 'turtle.fill',
    inside: inside === undefined ? {} : { do: inside },
  });
  return { id: ourId(block), nextDock: docksOf(endFill)[0] ?? null };
}

// The old app shows a grid by printing its grid block.
function print(conversion: Conversion, block: OldBlock): Made {
  const [valueDock = null, nextDock = null] = docksOf(block);
  const value = findBlock(conversion, valueDock);
  if (value?.name !== 'grid') return applyRule(conversion, block, PRINT_RULE);
  const gridName = asText(value.value);
  const staff = lookUp(STAFFS, gridName);
  const grid = lookUp(GRIDS, gridName);
  if (staff !== undefined) {
    addBlock(conversion, ourId(block), { name: 'music.show-staff', slots: { staff } });
  } else if (grid !== undefined) {
    addBlock(conversion, ourId(block), { name: 'stage.show-grid', slots: { grid } });
  } else {
    return placeholder(conversion, block, true);
  }
  return { id: ourId(block), nextDock };
}

function setColor(conversion: Conversion, block: OldBlock): Made {
  const [colorDock = null, nextDock = null] = docksOf(block);
  const color = lookUp(PEN_COLORS, findBlock(conversion, colorDock)?.name ?? '');
  if (color === undefined) return applyRule(conversion, block, SET_COLOR_RULE);
  addBlock(conversion, ourId(block), { name: 'turtle.set-color', slots: { color } });
  return { id: ourId(block), nextDock };
}

/** The stage and pen blocks that need more than a plain rule, by old block name. */
export const STAGE_SPECIALS: Readonly<Record<string, SpecialRule>> = {
  fillscreen: fillScreen,
  background: backgroundFromPen,
  beginfill: beginFill,
  print,
  setcolor: setColor,
};
