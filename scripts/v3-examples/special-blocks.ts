import {
  addBlock,
  applyRule,
  convertByRule,
  convertChain,
  docksOf,
  findBlock,
  ourId,
  placeholder,
  slotValue,
} from './conversion.ts';
import type { Conversion, Made, OurBlock, SpecialRule } from './conversion.ts';
import { convertPitch, randomPitchName, readPitchPair } from './pitch-blocks.ts';
import { connectBlocks, makeBlock } from './program-blocks.ts';
import type { Plain, V3Block } from './read-v3-file.ts';
import { DATA_SPECIALS } from './data-blocks.ts';
import { fixedText } from './fixed-text.ts';
import { addEventStack, listenToTurtle, SENSORS_MEDIA_SPECIALS } from './sensors-media-blocks.ts';
import { SOUND_FILE_SPECIALS } from './sound-file-blocks.ts';
import { BLOCK_RULES } from './v3-block-table.ts';
import { asText, isLiteral, readLiteral } from './v3-literals.ts';

/** The text or number in a v3 literal block at this dock, as text. Undefined when it isn't a literal. */
function literalText(conversion: Conversion, dock: number | null): string | undefined {
  const block = findBlock(conversion, dock);
  if (block === undefined || !isLiteral(block.name)) return undefined;
  const value = readLiteral(block.name, block.value);
  return typeof value === 'string' || typeof value === 'number' ? String(value) : undefined;
}

function convertStart(conversion: Conversion, block: V3Block): Made {
  const start: OurBlock = { name: 'logic.start', slots: {} };
  conversion.start = start;
  const inside = convertChain(conversion, docksOf(block)[0] ?? null);
  conversion.start = undefined;
  addBlock(conversion, ourId(block), {
    ...start,
    inside: inside === undefined ? {} : { do: inside },
  });
  return { id: ourId(block), nextDock: null };
}

// v3 names a turtle with "set name". In a start stack, the first name becomes our start block's name.
// Every other "set name" becomes the ensemble block that renames a turtle while running.
function setTurtleName(conversion: Conversion, block: V3Block): Made {
  const [nameDock = null, nextDock = null] = docksOf(block);
  const turtleName = literalText(conversion, nameDock);
  const start = conversion.start;
  if (turtleName === undefined || start === undefined || start.slots?.name !== undefined) {
    return applyRule(conversion, block, { name: 'ensemble.set-name', slots: ['name'] });
  }
  start.slots = { name: turtleName };
  return { id: undefined, nextDock };
}

// v3's add finds its box by a named box, a box block (its name may be worked out), or a word.
function boxName(conversion: Conversion, box: V3Block | undefined): Plain | undefined {
  if (box?.name === 'namedbox') return asText(box.value);
  if (box?.name === 'box') return slotValue(conversion, box.connections[1] ?? null, '');
  if (box?.name === 'text') return asText(box.value);
  return undefined;
}

// v3's "add" blocks can change a turtle or volume value too; we have a block that sets each one.
const VALUE_SETTERS: Record<string, [setter: string, slot: string]> = {
  color: ['turtle.set-hue', 'hue'],
  shade: ['turtle.set-shade', 'shade'],
  grey: ['turtle.set-grey', 'grey'],
  pensize: ['turtle.set-pen-size', 'size'],
  heading: ['turtle.set-heading', 'degrees'],
  x: ['turtle.set-xy', 'x'],
  y: ['turtle.set-xy', 'y'],
  notevolumefactor: ['music.set-master-volume', 'volume'],
};

function addToValue(
  conversion: Conversion,
  block: V3Block,
  target: V3Block,
  by: Plain,
): string | undefined {
  const setter = VALUE_SETTERS[target.name];
  if (setter === undefined) return undefined;
  const id = ourId(block);
  const valueRule = BLOCK_RULES[target.name];
  addBlock(conversion, `${id}v`, { name: valueRule?.name ?? '' });
  addBlock(conversion, `${id}p`, {
    name: 'logic.plus',
    slots: { left: { block: `${id}v` }, right: by },
  });
  const slots: Record<string, Plain> = { [setter[1]]: { block: `${id}p` } };
  if (setter[0] === 'turtle.set-xy') {
    const other = setter[1] === 'x' ? 'y' : 'x';
    addBlock(conversion, `${id}o`, { name: `turtle.${other}` });
    slots[other] = { block: `${id}o` };
  }
  addBlock(conversion, id, { name: setter[0], slots });
  return id;
}

// v3's "add 1", "subtract 1" and "add" change a box, or a turtle value, by an amount.
function changeBy(
  conversion: Conversion,
  block: V3Block,
  by: Plain,
  nextDock: number | null,
): Made {
  const target = findBlock(conversion, docksOf(block)[0] ?? null);
  const name = boxName(conversion, target);
  if (name !== undefined) {
    addBlock(conversion, ourId(block), { name: 'logic.change-by', slots: { name, by } });
    return { id: ourId(block), nextDock };
  }
  const id = target === undefined ? undefined : addToValue(conversion, block, target, by);
  return id === undefined ? placeholder(conversion, block, true) : { id, nextDock };
}

function addAmount(conversion: Conversion, block: V3Block): Made {
  const [, amountDock = null, nextDock = null] = docksOf(block);
  return changeBy(
    conversion,
    block,
    slotValue(conversion, amountDock, 'logic.change-by by') ?? 1,
    nextDock,
  );
}

// v3's "do" and "calculate" with inputs: the name, then any number of inputs, then the next block.
function callWithInputs(blockName: string, hasNameDock: boolean, isValue: boolean): SpecialRule {
  return (conversion, block) => {
    const docks = docksOf(block);
    const nextDock = isValue ? null : (docks.pop() ?? null);
    const nameDock = hasNameDock ? docks.shift() : undefined;
    const name = hasNameDock ? literalText(conversion, nameDock ?? null) : asText(block.value);
    if (name === undefined) return placeholder(conversion, block, !isValue);
    const inputs = docks.map((dock) => slotValue(conversion, dock, '') ?? 0);
    addBlock(conversion, ourId(block), { name: blockName, slots: { name, inputs } });
    return { id: ourId(block), nextDock };
  };
}

// v3's "on event do action" becomes a "when I receive" stack that does the action (11 §7.1).
// An event named after the turtle, like its name and "-click", is known in a start stack that names it.
function listen(conversion: Conversion, block: V3Block): Made {
  const turtleEvent = listenToTurtle(conversion, block);
  if (turtleEvent !== undefined) return turtleEvent;
  const [eventDock = null, actionDock = null, nextDock = null] = docksOf(block);
  const event = fixedText(conversion, eventDock);
  const action = fixedText(conversion, actionDock);
  if (event === undefined || action === undefined) return placeholder(conversion, block, true);
  const hasSame = Object.values(conversion.blocks).some(
    (made) =>
      made.name === 'logic.when-i-receive' &&
      made.slots?.name === event &&
      conversion.blocks[made.inside?.do ?? '']?.slots?.name === action,
  );
  if (!hasSame) {
    addEventStack(
      conversion,
      block,
      { name: 'logic.when-i-receive', slots: { name: event } },
      action,
    );
  }
  return { id: undefined, nextDock };
}

// v3's "pitch number" value is the current pitch as a number.
function currentPitchNumber(conversion: Conversion, block: V3Block): Made {
  const id = ourId(block);
  addBlock(conversion, `${id}c`, { name: 'music.current-pitch' });
  addBlock(conversion, id, {
    name: 'music.pitch-as',
    slots: { pitch: { block: `${id}c` }, as: 'pitch-number' },
  });
  return { id, nextDock: null };
}

// v3's rhythm blocks give the note value as the bottom of a fraction: 8 means 1/8.
function rhythm(conversion: Conversion, block: V3Block): Made {
  const [countDock = null, bottomDock = null, nextDock = null] = docksOf(block);
  const bottom = slotValue(conversion, bottomDock, '');
  const value = typeof bottom === 'number' ? (bottom === 1 ? 1 : `1/${String(bottom)}`) : '1/4';
  const slots: Record<string, Plain> = { value };
  const count = slotValue(conversion, countDock, '');
  if (count !== undefined) slots.count = count;
  addBlock(conversion, ourId(block), { name: 'music.rhythm', slots });
  return { id: ourId(block), nextDock };
}

function isPlugged(value: Plain | undefined): boolean {
  return typeof value === 'object' && value !== null;
}

// v3's tuplet fits the notes inside into a number of notes of one value, like 1 × 1/8.
// Our tuplet's value is one fraction, so a worked-out count or value can't fit it.
function tuplet(conversion: Conversion, block: V3Block): Made {
  const [countDock = null, bottomDock = null, insideDock = null, nextDock = null] = docksOf(block);
  const count = slotValue(conversion, countDock, '');
  const bottom = slotValue(conversion, bottomDock, '');
  if (isPlugged(count) || isPlugged(bottom)) return placeholder(conversion, block, true);
  const isFixed = typeof count === 'number' && typeof bottom === 'number';
  const inside = convertChain(conversion, insideDock);
  addBlock(conversion, ourId(block), {
    name: 'music.tuplet',
    slots: { value: isFixed ? `${String(count)}/${String(bottom)}` : '1/2' },
    inside: inside === undefined ? {} : { do: inside },
  });
  return { id: ourId(block), nextDock };
}

function withPitch(blockName: string, slotName: string, pitchFirst: boolean): SpecialRule {
  return (conversion, block) => {
    const docks = docksOf(block);
    const pitchDocks = pitchFirst ? docks.slice(0, 2) : docks.slice(1, 3);
    const pitch = readPitchPair(conversion, pitchDocks[0] ?? null, pitchDocks[1] ?? null);
    if (pitch === undefined) return placeholder(conversion, block, true);
    const slots: Record<string, Plain> = { [slotName]: pitch };
    if (!pitchFirst) slots.temperament = slotValue(conversion, docks[0] ?? null, '') ?? 'equal';
    addBlock(conversion, ourId(block), { name: blockName, slots });
    return { id: ourId(block), nextDock: docks[pitchFirst ? 2 : 3] ?? null };
  };
}

// v3's repeat rounds a worked-out count down; ours needs a whole number, so a round-down block does it.
function repeat(conversion: Conversion, block: V3Block): Made {
  const made = applyRule(conversion, block, BLOCK_RULES.repeat ?? { name: 'logic.repeat' });
  const slots = conversion.blocks[ourId(block)]?.slots;
  const times = slots?.times;
  if (slots === undefined || typeof times !== 'object' || times === null) return made;
  addBlock(conversion, ourId(block, 'r'), { name: 'logic.round-down', slots: { value: times } });
  slots.times = { block: ourId(block, 'r') };
  return made;
}

// A key worked out while running, like a number-to-pitch, is read as its pitch's letter name, like B♭.
function setKey(conversion: Conversion, block: V3Block): Made {
  const made = applyRule(conversion, block, BLOCK_RULES.setkey2 ?? { name: 'music.set-key' });
  const slots = conversion.blocks[ourId(block)]?.slots;
  const key = slots?.key;
  if (slots === undefined || typeof key !== 'object' || key === null) return made;
  addBlock(conversion, ourId(block, 'k'), {
    name: 'music.pitch-as',
    slots: { pitch: key, as: 'alphabet' },
  });
  slots.key = { block: ourId(block, 'k') };
  return made;
}

// Inside a pitch, v3's plus joins a scale degree and an accidental, like 1♮; our pitch can't read that.
function plus(conversion: Conversion, block: V3Block): Made {
  const docks = docksOf(block);
  const hasAccidental = docks.some(
    (dock) => findBlock(conversion, dock)?.name === 'accidentalname',
  );
  if (hasAccidental) return placeholder(conversion, block, false);
  return applyRule(conversion, block, BLOCK_RULES[block.name] ?? { name: 'logic.plus' });
}

/** The v3 blocks that need more than a plain rule, by v3 name. */
export const SPECIAL_RULES: Readonly<Record<string, SpecialRule>> = {
  start: convertStart,
  setturtlename2: setTurtleName,
  pitch: convertPitch,
  repeat,
  setkey2: setKey,
  incrementOne: (conversion, block) => changeBy(conversion, block, 1, docksOf(block)[1] ?? null),
  decrementOne: (conversion, block) => changeBy(conversion, block, -1, docksOf(block)[1] ?? null),
  increment: addAmount,
  doArg: callWithInputs('logic.do', true, false),
  nameddoArg: callWithInputs('logic.do', false, false),
  calcArg: callWithInputs('logic.calc', true, true),
  namedcalcArg: callWithInputs('logic.calc', false, true),
  listen,
  mypitch: currentPitchNumber,
  rhythm,
  rhythm2: rhythm,
  tuplet2: tuplet,
  settemperament: withPitch('music.set-temperament', 'base', false),
  setpitchnumberoffset: withPitch('music.set-pitch-number-offset', 'pitch', true),
  makeblock: makeBlock,
  dockblock: connectBlocks,
  plus,
  plus2: plus,
  random: (conversion, block) =>
    randomPitchName(conversion, block) ?? convertByRule(conversion, block, false),
  ...SENSORS_MEDIA_SPECIALS,
  ...DATA_SPECIALS,
  ...SOUND_FILE_SPECIALS,
};
