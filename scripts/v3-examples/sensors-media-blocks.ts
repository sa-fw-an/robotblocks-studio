import {
  addBlock,
  applyRule,
  convertChain,
  docksOf,
  findBlock,
  ourId,
  placeholder,
  slotValue,
} from './conversion.ts';
import type { Conversion, Made, SpecialRule } from './conversion.ts';
import type { Plain, V3Block } from './read-v3-file.ts';
import { BLOCK_RULES } from './v3-block-table.ts';
import { asText, isLiteral, readLiteral } from './v3-literals.ts';
import { keepPicture } from './v3-pictures.ts';

// v3's events on a turtle, given by these value blocks, and the sensors Start block for each.
const TURTLE_EVENT_STARTS: Record<string, string> = {
  myclick: 'sensors.when-turtle-clicked',
  mycursorover: 'sensors.when-cursor-over',
  mycursorout: 'sensors.when-cursor-out',
  mycursordown: 'sensors.when-cursor-down',
  mycursorup: 'sensors.when-cursor-up',
};
// v3's grids that ours has, by the name v3's grid block holds.
const GRIDS: Record<string, string> = {
  Cartesian: 'cartesian',
  polar: 'polar',
  'Cartesian/Polar': 'cartesian-polar',
  none: 'none',
};
// v3's staff grids, which music's show-staff draws here, by the name v3's grid block holds.
const STAFFS: Record<string, string> = {
  treble: 'treble',
  'grand staff': 'grand',
  'mezzo-soprano': 'mezzo-soprano',
  alto: 'alto',
  tenor: 'tenor',
  bass: 'bass',
};
const MILLISECONDS = 1000;

function isPicture(value: Plain | undefined): boolean {
  return typeof value === 'string' && /^(data:|https?:\/\/)/.test(value);
}

// A literal picture is left out (10 §4); a plugged block, like an image block, is kept.
function pictureSlot(conversion: Conversion, dock: number | null): Plain | undefined {
  const value = slotValue(conversion, dock, '');
  return isPicture(value) ? undefined : value;
}

function withPicture(blockName: string, slotNames: [string, string]): SpecialRule {
  return (conversion, block) => {
    const [sizeDock = null, pictureDock = null, nextDock = null] = docksOf(block);
    const slots: Record<string, Plain> = {};
    const size = slotValue(conversion, sizeDock, '');
    const picture = pictureSlot(conversion, pictureDock);
    if (size !== undefined) slots[slotNames[0]] = size;
    if (picture !== undefined) slots[slotNames[1]] = picture;
    addBlock(conversion, ourId(block), { name: blockName, slots });
    return { id: ourId(block), nextDock };
  };
}

// v3's media block holds its picture as a data: text; ours points its file slot at that picture, kept as an asset.
function mediaPicture(conversion: Conversion, block: V3Block): Made {
  const dataText = typeof block.value === 'string' ? block.value : '';
  const asset = keepPicture(conversion.pictures, dataText);
  const slots: Record<string, Plain> = asset === undefined ? {} : { file: { asset } };
  addBlock(conversion, ourId(block), { name: 'media.image', slots });
  return { id: ourId(block), nextDock: null };
}

/** The text of the v3 literal block at this dock. Undefined when it isn't a literal. */
export function literalAt(conversion: Conversion, dock: number | null): string | undefined {
  const block = findBlock(conversion, dock);
  if (block === undefined || !isLiteral(block.name)) return undefined;
  return asText(readLiteral(block.name, block.value));
}

/** A new stack for v3's listen block: this Start block, with a `do` of the action inside, where v3 placed the listen. */
export function addEventStack(
  conversion: Conversion,
  listen: V3Block,
  start: { name: string; slots: Record<string, Plain> },
  action: string,
): void {
  addBlock(conversion, ourId(listen, 'w'), { ...start, inside: { do: ourId(listen, 'd') } });
  addBlock(conversion, ourId(listen, 'd'), {
    name: 'logic.do',
    slots: { name: action, inputs: [] },
  });
  conversion.stacks.push({ top: ourId(listen, 'w'), x: listen.x, y: listen.y });
}

// The turtle is the one whose start stack listens; any turtle when that stack has no name.
function listeningTurtle(conversion: Conversion): string {
  const name = conversion.start?.slots?.name;
  return typeof name === 'string' ? name : '';
}

/** v3's "on event do action" where the event is a turtle's click or cursor: a sensors Start that does the action. Undefined for any other event. */
export function listenToTurtle(conversion: Conversion, block: V3Block): Made | undefined {
  const [eventDock = null, actionDock = null, nextDock = null] = docksOf(block);
  const startName = TURTLE_EVENT_STARTS[findBlock(conversion, eventDock)?.name ?? ''];
  const action = literalAt(conversion, actionDock);
  if (startName === undefined || action === undefined) return undefined;
  addEventStack(
    conversion,
    block,
    { name: startName, slots: { turtle: listeningTurtle(conversion) } },
    action,
  );
  return { id: undefined, nextDock };
}

// v3's background with hue, shade and grey numbers fills the stage with that colour.
function fillScreen(conversion: Conversion, block: V3Block): Made {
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

// v3's background fills the stage with the turtle's pen colour; ours takes its hue.
function backgroundFromPen(conversion: Conversion, block: V3Block): Made {
  addBlock(conversion, ourId(block, 'c'), { name: 'turtle.color' });
  addBlock(conversion, ourId(block), {
    name: 'stage.set-background',
    slots: { color: { block: ourId(block, 'c') } },
  });
  return { id: ourId(block), nextDock: docksOf(block)[0] ?? null };
}

function nextOf(conversion: Conversion, block: V3Block): V3Block | undefined {
  return findBlock(conversion, block.connections.at(-1) ?? null);
}

function aboveOf(conversion: Conversion, block: V3Block): V3Block | undefined {
  const above = block.connections[0] ?? null;
  return above === null ? undefined : conversion.v3Blocks.get(above);
}

// The end fill below a begin fill in the same stack, if there is one.
function findEndFill(conversion: Conversion, beginFill: V3Block): V3Block | undefined {
  for (let block = nextOf(conversion, beginFill); block !== undefined;) {
    if (block.name === 'endfill') return block;
    if (block.name === 'beginfill') return undefined;
    block = nextOf(conversion, block);
  }
  return undefined;
}

// v3's begin fill … end fill becomes our fill Holder, with the blocks between them inside.
function beginFill(conversion: Conversion, block: V3Block): Made {
  const endFill = findEndFill(conversion, block);
  if (endFill === undefined) return placeholder(conversion, block, true);
  const inside = convertChain(conversion, docksOf(block)[0] ?? null);
  addBlock(conversion, ourId(block), {
    name: 'turtle.fill',
    inside: inside === undefined ? {} : { do: inside },
  });
  return { id: ourId(block), nextDock: docksOf(endFill)[0] ?? null };
}

// An end fill under a begin fill ends that fill's mouth; one on its own stays a placeholder.
function endFill(conversion: Conversion, block: V3Block): Made {
  for (let above = aboveOf(conversion, block); above !== undefined;) {
    if (above.name === 'beginfill') return { id: undefined, nextDock: null };
    above = aboveOf(conversion, above);
  }
  return placeholder(conversion, block, true);
}

// v3 shows a grid by printing its grid block (v3's ExtrasBlocks print).
function print(conversion: Conversion, block: V3Block): Made {
  const [valueDock = null, nextDock = null] = docksOf(block);
  const value = findBlock(conversion, valueDock);
  const printRule = BLOCK_RULES.print;
  if (value?.name !== 'grid' && printRule !== undefined)
    return applyRule(conversion, block, printRule);
  const gridName = asText(value?.value);
  const staff = STAFFS[gridName];
  const grid = GRIDS[gridName];
  if (staff !== undefined) {
    addBlock(conversion, ourId(block), { name: 'music.show-staff', slots: { staff } });
  } else if (grid !== undefined) {
    addBlock(conversion, ourId(block), { name: 'stage.show-grid', slots: { grid } });
  } else {
    return placeholder(conversion, block, true);
  }
  return { id: ourId(block), nextDock };
}

// v3's note in milliseconds becomes our note in seconds.
function noteInMilliseconds(conversion: Conversion, block: V3Block): Made {
  const [lengthDock = null, insideDock = null, nextDock = null] = docksOf(block);
  const length = slotValue(conversion, lengthDock, '');
  let seconds: Plain = 0.5;
  if (typeof length === 'number') seconds = length / MILLISECONDS;
  if (typeof length === 'object' && length !== null) {
    addBlock(conversion, ourId(block, 's'), {
      name: 'logic.divide',
      slots: { left: length, right: MILLISECONDS },
    });
    seconds = { block: ourId(block, 's') };
  }
  const inside = convertChain(conversion, insideDock);
  addBlock(conversion, ourId(block), {
    name: 'music.note-seconds',
    slots: { seconds },
    inside: inside === undefined ? {} : { do: inside },
  });
  return { id: ourId(block), nextDock };
}

// v3's white and black in set colour make the pen white or black, as a colour our set colour reads.
const PEN_COLORS: Record<string, Plain> = {
  white: { hue: 0, shade: 100, grey: 0 },
  black: { hue: 0, shade: 0, grey: 0 },
};

function setColor(conversion: Conversion, block: V3Block): Made {
  const [colorDock = null, nextDock = null] = docksOf(block);
  const color = PEN_COLORS[findBlock(conversion, colorDock)?.name ?? ''];
  const hueRule = BLOCK_RULES.setcolor ?? { name: 'turtle.set-hue' };
  if (color === undefined) return applyRule(conversion, block, hueRule);
  addBlock(conversion, ourId(block), { name: 'turtle.set-color', slots: { color } });
  return { id: ourId(block), nextDock };
}

/** The sensors, media, stage and pen blocks that need more than a plain rule, by v3 name. */
export const SENSORS_MEDIA_SPECIALS: Readonly<Record<string, SpecialRule>> = {
  turtleshell: withPicture('media.costume', ['size', 'picture']),
  show: withPicture('media.show', ['size', 'what']),
  fillscreen: fillScreen,
  background: backgroundFromPen,
  beginfill: beginFill,
  endfill: endFill,
  print,
  osctime: noteInMilliseconds,
  setcolor: setColor,
  media: mediaPicture,
};
