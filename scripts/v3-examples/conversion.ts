import type { Plain, V3Block } from './read-v3-file.ts';
import {
  FRACTION_SLOTS,
  NUMBERS_ONLY_BLOCKS,
  SEE_THROUGH_BLOCKS,
  SPECIAL_VALUES,
  UNSUPPORTED_VALUES,
} from './v3-block-kinds.ts';
import { BLOCK_RULES } from './v3-block-table.ts';
import type { BlockRule } from './v3-block-table.ts';
import { asText, isLiteral, readLiteral } from './v3-literals.ts';
import type { KeptPictures } from './v3-pictures.ts';

/** One of our blocks as a project file holds it (05 §3.1). */
export type OurBlock = {
  name: string;
  slots?: Record<string, Plain>;
  next?: string;
  inside?: Record<string, string>;
  collapsed?: boolean;
};

/** One stack: its top block and where it sits (05 §3.2). */
export type OurStack = { top: string; x: number; y: number };

/** What one v3 block became: our block's id (none when it was left out), and the v3 dock of the block below it. */
export type Made = { id: string | undefined; nextDock: number | null };

/** Turns one v3 block that needs more than a plain rule into ours. */
export type SpecialRule = (conversion: Conversion, block: V3Block) => Made;

/** Everything one file's conversion builds up as it goes. */
export type Conversion = {
  v3Blocks: Map<number, V3Block>;
  blocks: Record<string, OurBlock>;
  stacks: OurStack[];
  // v3 blocks we have no block for, with how many became placeholders.
  unsupported: Map<string, number>;
  specials: Readonly<Record<string, SpecialRule>>;
  // The start block being converted, so v3's "set name" in its stack can name it.
  start: OurBlock | undefined;
  // The pictures v3's media blocks hold, kept as the project's assets.
  pictures: KeptPictures;
};

// Our blocks that end a stack: nothing may follow them (05 §3.5).
const END_BLOCKS = new Set(['logic.forever', 'logic.stop', 'logic.return']);
const START_BLOCKS = new Set(['logic.start', 'logic.action', 'logic.when-i-receive']);
// Placeholders are named after a plugin that doesn't exist, so they keep v3's block as it was (05 §9).
const PLACEHOLDER_PLUGIN = 'v3';

/** Our id for a v3 block, with a suffix for the extra blocks one v3 block may become. */
export function ourId(block: V3Block, suffix = ''): string {
  return `b${block.id}${suffix}`;
}

/** The v3 block at a dock, skipping the layout blocks v3 puts in between. */
export function findBlock(conversion: Conversion, dock: number | null): V3Block | undefined {
  let block = dock === null ? undefined : conversion.v3Blocks.get(dock);
  while (block !== undefined && SEE_THROUGH_BLOCKS.has(block.name)) {
    const below = block.connections[1] ?? null;
    block = below === null ? undefined : conversion.v3Blocks.get(below);
  }
  return block;
}

/** The v3 block's docks after the block above it. */
export function docksOf(block: V3Block): (number | null)[] {
  return block.connections.slice(1);
}

function countUnsupported(conversion: Conversion, name: string): void {
  conversion.unsupported.set(name, (conversion.unsupported.get(name) ?? 0) + 1);
}

function readNumberBlock(block: V3Block | undefined): number | undefined {
  if (block?.name !== 'number') return undefined;
  const value = readLiteral('number', block.value);
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

// v3 writes a note value like 1/4 as a divide block with two numbers.
function readFixedDivide(
  conversion: Conversion,
  block: V3Block,
  slotKey: string,
): Plain | undefined {
  if (block.name !== 'divide' && block.name !== 'division2') return undefined;
  const [top, bottom] = docksOf(block).map((dock) => readNumberBlock(findBlock(conversion, dock)));
  if (top === undefined || bottom === undefined || bottom === 0) return undefined;
  const isExactFraction = Number.isInteger(top) && Number.isInteger(bottom) && top % bottom !== 0;
  if (!FRACTION_SLOTS.has(slotKey) || !isExactFraction) return top / bottom;
  return `${String(top)}/${String(bottom)}`;
}

/** The slot value for a v3 argument dock: a plain value, or our plugged block. Undefined leaves the slot's default. */
export function slotValue(
  conversion: Conversion,
  dock: number | null,
  slotKey: string,
): Plain | undefined {
  const block = findBlock(conversion, dock);
  if (block === undefined) return undefined;
  if (isLiteral(block.name)) return readLiteral(block.name, block.value);
  const fixedDivide = readFixedDivide(conversion, block, slotKey);
  if (fixedDivide !== undefined) return fixedDivide;
  const id = valueBlock(conversion, block);
  return id === undefined ? undefined : { block: id };
}

/** True when a v3 block sits in a slot, not in a stack. */
function looksLikeValue(block: V3Block): boolean {
  if (isLiteral(block.name) || UNSUPPORTED_VALUES.has(block.name)) return true;
  if (SPECIAL_VALUES.has(block.name)) return true;
  return BLOCK_RULES[block.name]?.isValue === true;
}

function isNumberText(value: Plain | undefined): value is string {
  return typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value));
}

// A block that reads only numbers gets v3's typed text like "4" as the number 4.
function readNumberText(block: V3Block, value: Plain | undefined): Plain | undefined {
  return NUMBERS_ONLY_BLOCKS.has(block.name) && isNumberText(value) ? Number(value) : value;
}

// v3's plus joins words, and its random can pick between pitches; our blocks with number slots can't.
function hasWordArgument(conversion: Conversion, block: V3Block): boolean {
  if (!NUMBERS_ONLY_BLOCKS.has(block.name)) return false;
  return docksOf(block).some((dock) => {
    const argument = findBlock(conversion, dock);
    if (argument === undefined || !isLiteral(argument.name)) return false;
    const value = readLiteral(argument.name, argument.value);
    return typeof value !== 'number' && !isNumberText(value);
  });
}

function fillSlots(conversion: Conversion, block: V3Block, rule: BlockRule): Record<string, Plain> {
  const docks = docksOf(block);
  const slots: Record<string, Plain> = { ...rule.fixed };
  (rule.slots ?? []).forEach((slotName, index) => {
    const value = slotValue(conversion, docks[index] ?? null, `${rule.name} ${slotName}`);
    const typedValue = readNumberText(block, value);
    if (typedValue !== undefined) slots[slotName] = typedValue;
  });
  if (rule.ownValue !== undefined) {
    slots[rule.ownValue] = rule.readOwnValue?.(block.value) ?? asText(block.value);
  }
  return slots;
}

function fillMouths(
  conversion: Conversion,
  block: V3Block,
  rule: BlockRule,
): Record<string, string> {
  const docks = docksOf(block);
  const firstMouth = rule.slots?.length ?? 0;
  const inside: Record<string, string> = {};
  (rule.mouths ?? []).forEach((mouthName, index) => {
    const first = convertChain(conversion, docks[firstMouth + index] ?? null);
    if (first !== undefined) inside[mouthName] = first;
  });
  return inside;
}

/** Adds one of our blocks, leaving out empty slots and mouths. */
export function addBlock(conversion: Conversion, id: string, block: OurBlock): void {
  const { slots, inside, ...rest } = block;
  const hasSlots = slots !== undefined && Object.keys(slots).length > 0;
  const hasInside = inside !== undefined && Object.keys(inside).length > 0;
  conversion.blocks[id] = { ...rest, ...(hasSlots && { slots }), ...(hasInside && { inside }) };
}

/** Turns a v3 block into ours by a plain rule. */
export function applyRule(conversion: Conversion, block: V3Block, rule: BlockRule): Made {
  const id = ourId(block);
  const slots = fillSlots(conversion, block, rule);
  const inside = fillMouths(conversion, block, rule);
  addBlock(conversion, id, { name: rule.name, slots, inside });
  const nextIndex = (rule.slots?.length ?? 0) + (rule.mouths?.length ?? 0);
  return { id, nextDock: rule.isValue === true ? null : (docksOf(block)[nextIndex] ?? null) };
}

function withoutPicture(value: Plain | undefined): Plain {
  // Pictures are left out: a data: text is large, and a web address would reach outside the app (10 §4).
  if (typeof value === 'string' && /^(data:|https?:\/\/)/.test(value)) return '';
  return value ?? null;
}

/** A placeholder keeps v3's block: its value, each argument as a slot and each clamp as a mouth (05 §9). */
export function placeholder(conversion: Conversion, block: V3Block, isInStack: boolean): Made {
  countUnsupported(conversion, block.name);
  const id = ourId(block);
  const docks = docksOf(block);
  const nextDock = isInStack ? (docks.pop() ?? null) : null;
  const slots: Record<string, Plain> = {};
  const inside: Record<string, string> = {};
  if (block.value !== undefined) slots.value = withoutPicture(block.value);
  docks.forEach((dock, index) => {
    const target = findBlock(conversion, dock);
    if (target === undefined) return;
    if (!looksLikeValue(target)) {
      const first = convertChain(conversion, dock);
      if (first !== undefined) inside[`mouth${String(index + 1)}`] = first;
      return;
    }
    const value = slotValue(conversion, dock, '');
    if (value !== undefined) slots[`arg${String(index + 1)}`] = withoutPicture(value);
  });
  addBlock(conversion, id, { name: `${PLACEHOLDER_PLUGIN}.${block.name}`, slots, inside });
  return { id, nextDock };
}

/** Turns a v3 block into ours by its plain rule, or into a placeholder when it has none or our block can't read its words. */
export function convertByRule(conversion: Conversion, block: V3Block, isInStack: boolean): Made {
  const rule = BLOCK_RULES[block.name];
  if (rule === undefined || hasWordArgument(conversion, block)) {
    return placeholder(conversion, block, isInStack);
  }
  return applyRule(conversion, block, rule);
}

/** Turns a v3 block into ours, or into a placeholder. A placeholder's last dock is its next block only in a stack. */
function convertBlock(conversion: Conversion, block: V3Block, isInStack: boolean): Made {
  const special = conversion.specials[block.name];
  if (special !== undefined) return special(conversion, block);
  return convertByRule(conversion, block, isInStack);
}

/** Our id for a v3 Value block sitting in a slot. */
export function valueBlock(conversion: Conversion, block: V3Block): string | undefined {
  return convertBlock(conversion, block, false).id;
}

/** Converts a v3 stack from this dock down, and gives back our first block's id. */
export function convertChain(conversion: Conversion, dock: number | null): string | undefined {
  let first: string | undefined;
  let last: string | undefined;
  let block = findBlock(conversion, dock);
  while (block !== undefined) {
    const made = convertBlock(conversion, block, true);
    const below = findBlock(conversion, made.nextDock);
    if (made.id !== undefined) {
      if (last === undefined) first = made.id;
      else linkNext(conversion, last, made.id);
      last = made.id;
    }
    if (last !== undefined && below !== undefined && isEnd(conversion, last)) {
      convertStack(conversion, below);
      break;
    }
    block = below;
  }
  return first;
}

function isEnd(conversion: Conversion, id: string): boolean {
  const name = conversion.blocks[id]?.name ?? '';
  return END_BLOCKS.has(name) || START_BLOCKS.has(name);
}

function linkNext(conversion: Conversion, above: string, below: string): void {
  const block = conversion.blocks[above];
  if (block !== undefined) block.next = below;
}

// v3 also folds a note to one line; ours would hide its pitches, so only the stack tops stay collapsed.
/** Keeps v3's collapsed stack tops collapsed: a Start block shows only its top row (08 §4.4). */
export function copyCollapsed(conversion: Conversion): void {
  for (const v3Block of conversion.v3Blocks.values()) {
    const block = conversion.blocks[ourId(v3Block)];
    if (v3Block.isCollapsed && block !== undefined && START_BLOCKS.has(block.name)) {
      block.collapsed = true;
    }
  }
}

/** Converts a v3 block with nothing above it into one of our stacks, where v3 placed it. */
export function convertStack(conversion: Conversion, top: V3Block): void {
  if (isLiteral(top.name)) return;
  const id = looksLikeValue(top) ? valueBlock(conversion, top) : convertChain(conversion, top.id);
  if (id !== undefined) conversion.stacks.push({ top: id, x: top.x, y: top.y });
}
