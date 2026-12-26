import type { PlainValue } from '@rbs/plugin-api';
import {
  FRACTION_SLOTS,
  NUMBERS_ONLY_BLOCKS,
  SPECIAL_VALUES,
  TOOL_STARTS,
  UNSUPPORTED_VALUES,
} from './block-kinds';
import type { BlockRule } from './block-rule';
import { ruleFor } from './block-rules';
import { addBlock, countUnsupported, docksOf, findBlock, ourId } from './conversion';
import type { Conversion, Made } from './conversion';
import { lookUp } from './look-up';
import type { OldBlock } from './old-block';
import { asText, isLiteral, readLiteral } from './old-values';
import { withKnownDrum } from './unknown-drums';

// Our blocks that end a stack: nothing may follow them.
const END_BLOCKS = new Set(['logic.forever', 'logic.stop', 'logic.return']);
const START_BLOCKS = new Set([
  'logic.start',
  'logic.action',
  'logic.when-i-receive',
  ...TOOL_STARTS,
]);
/** A placeholder is named after a plugin that doesn't exist, so it keeps the old block as it was. */
export const PLACEHOLDER_PLUGIN = 'old-app';

function readNumberBlock(block: OldBlock | undefined): number | undefined {
  if (block?.name !== 'number') return undefined;
  const value = readLiteral('number', block.value);
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

// The old app writes a note value like 1/4 as a divide block with two numbers.
function readFixedDivide(
  conversion: Conversion,
  block: OldBlock,
  slotKey: string,
): PlainValue | undefined {
  if (block.name !== 'divide' && block.name !== 'division2') return undefined;
  const [top, bottom] = docksOf(block).map((dock) => readNumberBlock(findBlock(conversion, dock)));
  if (top === undefined || bottom === undefined || bottom === 0) return undefined;
  const isExactFraction = Number.isInteger(top) && Number.isInteger(bottom) && top % bottom !== 0;
  if (!FRACTION_SLOTS.has(slotKey) || !isExactFraction) return top / bottom;
  return `${String(top)}/${String(bottom)}`;
}

/** The slot value for an old argument dock: a plain value, or our plugged block. Undefined leaves the slot's default. */
export function slotValue(
  conversion: Conversion,
  dock: number | null,
  slotKey: string,
): PlainValue | undefined {
  const block = findBlock(conversion, dock);
  if (block === undefined) return undefined;
  if (isLiteral(block.name)) return readLiteral(block.name, block.value);
  const fixedDivide = readFixedDivide(conversion, block, slotKey);
  if (fixedDivide !== undefined) return fixedDivide;
  const id = valueBlock(conversion, block);
  return id === undefined ? undefined : { block: id };
}

// True when an old block sits in a slot, not in a stack.
function looksLikeValue(block: OldBlock): boolean {
  if (isLiteral(block.name) || UNSUPPORTED_VALUES.has(block.name)) return true;
  if (SPECIAL_VALUES.has(block.name)) return true;
  return ruleFor(block.name)?.isValue === true;
}

function isNumberText(value: PlainValue | undefined): value is string {
  return typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value));
}

// A block that reads only numbers gets typed text like "4" as the number 4.
function readNumberText(block: OldBlock, value: PlainValue | undefined): PlainValue | undefined {
  return NUMBERS_ONLY_BLOCKS.has(block.name) && isNumberText(value) ? Number(value) : value;
}

// The old plus joins words, and its random can pick between pitches; our blocks with number slots can't.
function hasWordArgument(conversion: Conversion, block: OldBlock): boolean {
  if (!NUMBERS_ONLY_BLOCKS.has(block.name)) return false;
  return docksOf(block).some((dock) => {
    const argument = findBlock(conversion, dock);
    if (argument === undefined || !isLiteral(argument.name)) return false;
    const value = readLiteral(argument.name, argument.value);
    return typeof value !== 'number' && !isNumberText(value);
  });
}

function fillSlots(
  conversion: Conversion,
  block: OldBlock,
  rule: BlockRule,
): Record<string, PlainValue> {
  const docks = docksOf(block);
  const slots: Record<string, PlainValue> = { ...rule.fixed };
  (rule.slots ?? []).forEach((slotName, index) => {
    const slotKey = `${rule.name} ${slotName}`;
    const value = slotValue(conversion, docks[index] ?? null, slotKey);
    const typedValue = readNumberText(block, value);
    if (typedValue !== undefined) slots[slotName] = withKnownDrum(conversion, slotKey, typedValue);
  });
  if (rule.ownValue !== undefined) {
    slots[rule.ownValue] = rule.readOwnValue?.(block.value) ?? asText(block.value);
  }
  return slots;
}

function fillMouths(
  conversion: Conversion,
  block: OldBlock,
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

/** Turns an old block into ours by a plain rule. */
export function applyRule(conversion: Conversion, block: OldBlock, rule: BlockRule): Made {
  const id = ourId(block);
  const slots = fillSlots(conversion, block, rule);
  const inside = fillMouths(conversion, block, rule);
  addBlock(conversion, id, { name: rule.name, slots, inside });
  const nextIndex = (rule.slots?.length ?? 0) + (rule.mouths?.length ?? 0);
  return { id, nextDock: rule.isValue === true ? null : (docksOf(block)[nextIndex] ?? null) };
}

/** True for a picture or sound written into a value: a `data:` text or a web address. */
export function isFileText(value: PlainValue | undefined): boolean {
  return typeof value === 'string' && /^(data:|https?:\/\/)/.test(value);
}

// A placeholder leaves out a file written into a value: it is large, and a web address would reach outside the app.
function withoutFile(value: PlainValue | undefined): PlainValue {
  if (isFileText(value)) return '';
  return value ?? null;
}

/** A placeholder keeps the old block: its value, each argument as a slot and each clamp as a mouth. */
export function placeholder(conversion: Conversion, block: OldBlock, isInStack: boolean): Made {
  countUnsupported(conversion, block.name);
  const docks = docksOf(block);
  const nextDock = isInStack ? (docks.pop() ?? null) : null;
  const slots: Record<string, PlainValue> = {};
  const inside: Record<string, string> = {};
  if (block.value !== undefined) slots.value = withoutFile(block.value);
  docks.forEach((dock, index) => {
    const target = findBlock(conversion, dock);
    if (target === undefined) return;
    if (!looksLikeValue(target)) {
      const first = convertChain(conversion, dock);
      if (first !== undefined) inside[`mouth${String(index + 1)}`] = first;
      return;
    }
    const value = slotValue(conversion, dock, '');
    if (value !== undefined) slots[`arg${String(index + 1)}`] = withoutFile(value);
  });
  const id = ourId(block);
  addBlock(conversion, id, { name: `${PLACEHOLDER_PLUGIN}.${block.name}`, slots, inside });
  return { id, nextDock };
}

/** Turns an old block into ours by its plain rule, or into a placeholder when it has none or our block can't read its words. */
export function convertByRule(conversion: Conversion, block: OldBlock, isInStack: boolean): Made {
  const rule = ruleFor(block.name);
  if (rule === undefined || hasWordArgument(conversion, block)) {
    return placeholder(conversion, block, isInStack);
  }
  return applyRule(conversion, block, rule);
}

// A placeholder's last dock is its next block only in a stack. A block already converted is left out.
function convertBlock(conversion: Conversion, block: OldBlock, isInStack: boolean): Made {
  if (conversion.converted.has(block.id)) return { id: undefined, nextDock: null };
  conversion.converted.add(block.id);
  const special = lookUp(conversion.specials, block.name);
  if (special !== undefined) return special(conversion, block);
  return convertByRule(conversion, block, isInStack);
}

/** Our id for an old Value block sitting in a slot. */
function valueBlock(conversion: Conversion, block: OldBlock): string | undefined {
  return convertBlock(conversion, block, false).id;
}

function isEnd(conversion: Conversion, id: string): boolean {
  const name = conversion.blocks[id]?.name ?? '';
  return END_BLOCKS.has(name) || START_BLOCKS.has(name);
}

function linkNext(conversion: Conversion, above: string, below: string): void {
  const block = conversion.blocks[above];
  if (block !== undefined) block.next = below;
}

/** Converts an old stack from this dock down, and gives back our first block's id. */
export function convertChain(conversion: Conversion, dock: number | null): string | undefined {
  let first: string | undefined;
  let last: string | undefined;
  let block = findBlock(conversion, dock);
  while (block !== undefined) {
    const made = convertBlock(conversion, block, true);
    const below = findBlock(conversion, made.nextDock);
    if (made.id !== undefined) {
      const top = made.firstId ?? made.id;
      if (last === undefined) first = top;
      else linkNext(conversion, last, top);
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

/** Converts an old block with nothing above it into one of our stacks, where the old app placed it. */
export function convertStack(conversion: Conversion, top: OldBlock): void {
  if (isLiteral(top.name)) return;
  const id = looksLikeValue(top) ? valueBlock(conversion, top) : convertChain(conversion, top.id);
  if (id !== undefined) conversion.stacks.push({ top: id, x: top.x, y: top.y });
}

/** Keeps the old collapsed stack tops collapsed: a Start block shows only its top row. */
export function copyCollapsed(conversion: Conversion): void {
  for (const oldBlock of conversion.oldBlocks.values()) {
    const block = conversion.blocks[ourId(oldBlock)];
    if (oldBlock.isCollapsed && block !== undefined && START_BLOCKS.has(block.name)) {
      block.collapsed = true;
    }
  }
}
