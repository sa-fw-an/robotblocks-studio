import type { PlainValue, ProjectBlock } from '@rbs/plugin-api';
import type { BlockRule } from './block-rule';
import { ruleFor } from './block-rules';
import { applyRule, convertChain, placeholder, slotValue } from './convert-blocks';
import { addBlock, docksOf, findBlock, ourId } from './conversion';
import type { Conversion, Made, SpecialRule } from './conversion';
import { literalAt } from './fixed-text';
import { lookUp } from './look-up';
import type { OldBlock } from './old-block';
import { asText } from './old-values';

const REPEAT_RULE: BlockRule = { name: 'logic.repeat', slots: ['times'], mouths: ['do'] };
// The old "add" blocks can change a turtle or volume value too; we have a block that sets each one.
// The old color setter is set colour, which also resets shade and grey, as our set colour does.
const VALUE_SETTERS: Record<string, { setter: string; slot: string }> = {
  color: { setter: 'turtle.set-color', slot: 'color' },
  shade: { setter: 'turtle.set-shade', slot: 'shade' },
  grey: { setter: 'turtle.set-grey', slot: 'grey' },
  pensize: { setter: 'turtle.set-pen-size', slot: 'size' },
  heading: { setter: 'turtle.set-heading', slot: 'degrees' },
  x: { setter: 'turtle.set-xy', slot: 'x' },
  y: { setter: 'turtle.set-xy', slot: 'y' },
  notevolumefactor: { setter: 'music.set-master-volume', slot: 'volume' },
};

// The old app names a new turtle "start", so that name is no name of its own.
const OLD_UNNAMED_START = 'start';

// A name the old start block kept becomes our start block's name, which names its turtle.
function startSlots(block: OldBlock): Record<string, PlainValue> {
  const name = block.startName;
  return name === undefined || name === '' || name === OLD_UNNAMED_START ? {} : { name };
}

function convertStart(conversion: Conversion, block: OldBlock): Made {
  const start: ProjectBlock = { name: 'logic.start', slots: startSlots(block) };
  conversion.start = start;
  const inside = convertChain(conversion, docksOf(block)[0] ?? null);
  conversion.start = undefined;
  addBlock(conversion, ourId(block), {
    ...start,
    inside: inside === undefined ? {} : { do: inside },
  });
  return { id: ourId(block), nextDock: null };
}

// The old app names a turtle with "set name". In a start stack, the first name becomes our start block's name.
// Every other "set name" becomes the ensemble block that renames a turtle while running.
function setTurtleName(conversion: Conversion, block: OldBlock): Made {
  const [nameDock = null, nextDock = null] = docksOf(block);
  const turtleName = literalAt(conversion, nameDock);
  const start = conversion.start;
  if (turtleName === undefined || start === undefined || start.slots?.name !== undefined) {
    return applyRule(conversion, block, { name: 'ensemble.set-name', slots: ['name'] });
  }
  start.slots = { name: turtleName };
  return { id: undefined, nextDock };
}

// The old add finds its box by a named box, a box block (its name may be worked out), or a word.
function boxName(conversion: Conversion, box: OldBlock | undefined): PlainValue | undefined {
  if (box?.name === 'namedbox' || box?.name === 'text') return asText(box.value);
  if (box?.name === 'box') return slotValue(conversion, box.connections[1] ?? null, '');
  return undefined;
}

function addToValue(conversion: Conversion, block: OldBlock, target: OldBlock, by: PlainValue) {
  const found = lookUp(VALUE_SETTERS, target.name);
  const valueBlockName = ruleFor(target.name)?.name;
  if (found === undefined || valueBlockName === undefined) return undefined;
  const id = ourId(block);
  addBlock(conversion, `${id}v`, { name: valueBlockName });
  addBlock(conversion, `${id}p`, {
    name: 'logic.plus',
    slots: { left: { block: `${id}v` }, right: by },
  });
  const slots: Record<string, PlainValue> = { [found.slot]: { block: `${id}p` } };
  if (found.setter === 'turtle.set-xy') {
    const other = found.slot === 'x' ? 'y' : 'x';
    addBlock(conversion, `${id}o`, { name: `turtle.${other}` });
    slots[other] = { block: `${id}o` };
  }
  addBlock(conversion, id, { name: found.setter, slots });
  return id;
}

// The old "add 1", "subtract 1" and "add" change a box, or a turtle value, by an amount.
function changeBy(
  conversion: Conversion,
  block: OldBlock,
  by: PlainValue,
  nextDock: number | null,
) {
  const target = findBlock(conversion, docksOf(block)[0] ?? null);
  const name = boxName(conversion, target);
  if (name !== undefined) {
    addBlock(conversion, ourId(block), { name: 'logic.change-by', slots: { name, by } });
    return { id: ourId(block), nextDock };
  }
  const id = target === undefined ? undefined : addToValue(conversion, block, target, by);
  return id === undefined ? placeholder(conversion, block, true) : { id, nextDock };
}

function addAmount(conversion: Conversion, block: OldBlock): Made {
  const [, amountDock = null, nextDock = null] = docksOf(block);
  const by = slotValue(conversion, amountDock, 'logic.change-by by') ?? 1;
  return changeBy(conversion, block, by, nextDock);
}

// The old "do" and "calculate" with inputs: the name, then any number of inputs, then the next block.
function callWithInputs(blockName: string, hasNameDock: boolean, isValue: boolean): SpecialRule {
  return (conversion, block) => {
    const docks = docksOf(block);
    const nextDock = isValue ? null : (docks.pop() ?? null);
    const nameDock = hasNameDock ? (docks.shift() ?? null) : null;
    const name = hasNameDock ? literalAt(conversion, nameDock) : asText(block.value);
    if (name === undefined) return placeholder(conversion, block, !isValue);
    const inputs = docks.map((dock) => slotValue(conversion, dock, '') ?? 0);
    addBlock(conversion, ourId(block), { name: blockName, slots: { name, inputs } });
    return { id: ourId(block), nextDock };
  };
}

// The old repeat rounds a worked-out count down; ours needs a whole number, so a round-down block does it.
function repeat(conversion: Conversion, block: OldBlock): Made {
  const made = applyRule(conversion, block, REPEAT_RULE);
  const slots = conversion.blocks[ourId(block)]?.slots;
  const times = slots?.times;
  if (slots === undefined || typeof times !== 'object' || times === null) return made;
  addBlock(conversion, ourId(block, 'r'), { name: 'logic.round-down', slots: { value: times } });
  slots.times = { block: ourId(block, 'r') };
  return made;
}

/** The start, name, box, action and repeat blocks that need more than a plain rule, by old block name. */
export const FLOW_SPECIALS: Readonly<Record<string, SpecialRule>> = {
  start: convertStart,
  setturtlename2: setTurtleName,
  repeat,
  incrementOne: (conversion, block) => changeBy(conversion, block, 1, docksOf(block)[1] ?? null),
  decrementOne: (conversion, block) => changeBy(conversion, block, -1, docksOf(block)[1] ?? null),
  increment: addAmount,
  doArg: callWithInputs('logic.do', true, false),
  nameddoArg: callWithInputs('logic.do', false, false),
  calcArg: callWithInputs('logic.calc', true, true),
  namedcalcArg: callWithInputs('logic.calc', false, true),
};
