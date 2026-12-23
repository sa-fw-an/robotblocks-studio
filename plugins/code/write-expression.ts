import { isList } from '@rbs/plugin-api';
import type { BlockId, Project, ProjectBlock, ProjectSlotValue } from '@rbs/plugin-api';
import type { CodeShape, SlotShape } from './code-shape';
import type { CodeShapes } from './code-shapes';
import type { Operator } from './operators';
import { pluggedId, writeSlotValue } from './write-value';

/** Every block plugged into a block's slots, in any order. */
function listPlugged(block: ProjectBlock): BlockId[] {
  return Object.values(block.slots ?? {}).flatMap((value) => {
    const items = isList(value) ? value : [value];
    return items.flatMap((item) => pluggedId(item) ?? []);
  });
}

/** The project being written, the code shape of each block it may hold, and how to write the mouth of a value block. */
export type CodeSource = {
  project: Project;
  shapes: CodeShapes;
  // Gives `async () => { … }` over several lines. It writes statements, which only write-code.ts can.
  writeMouth: (block: ProjectBlock, mouth: string) => string;
};

// A block with its own saved data keeps more than its slots, which code can't hold.
function hasOnlySlots(block: ProjectBlock): boolean {
  return block.data === undefined;
}

/** Whether a value block, and every block plugged into it, has a code shape. */
function canWriteValue(source: CodeSource, id: BlockId): boolean {
  const block = source.project.blocks[id];
  if (block === undefined || !hasOnlySlots(block)) return false;
  if (source.shapes.byName.get(block.name)?.form !== 'value') return false;
  return listPlugged(block).every((plugged) => canWriteValue(source, plugged));
}

/** Whether a block that isn't a value can be written as code, with every block plugged into it. */
export function canWriteStatement(source: CodeSource, block: ProjectBlock): boolean {
  const shape = source.shapes.byName.get(block.name);
  if (shape === undefined || shape.form === 'value' || !hasOnlySlots(block)) return false;
  return listPlugged(block).every((plugged) => canWriteValue(source, plugged));
}

// A slot that was never saved holds its default. A saved `null` is an empty slot, and stays empty.
function slotValue(block: ProjectBlock, slot: SlotShape): ProjectSlotValue {
  const saved = block.slots?.[slot.name];
  return saved === undefined ? slot.default : saved;
}

/** A block's slot values as JavaScript, in the shape's order. An unsaved slot gives its default. */
export function writeArguments(
  source: CodeSource,
  block: ProjectBlock,
  shape: CodeShape,
): string[] {
  return shape.slots.map((slot) =>
    writeSlotValue(slotValue(block, slot), (id) => writeValueBlock(source, id).text),
  );
}

// A value as code, and how tightly it holds together, so a sign beside it knows if it needs ( ).
type Written = { text: string; precedence: number };

// A call or a single value never needs brackets.
const WHOLE = Infinity;

// A value beside a sign, in brackets when it holds together more loosely than `lowest`.
// A list is always in brackets, since a slot that starts with `[` is read as a list of values.
function writeOperand(source: CodeSource, value: ProjectSlotValue, lowest: number): string {
  const plugged = pluggedId(value);
  const written =
    plugged === undefined
      ? { text: writeSlotValue(value, (id) => writeValueBlock(source, id).text), precedence: WHOLE }
      : writeValueBlock(source, plugged);
  const needsBrackets = written.precedence < lowest || isList(value);
  return needsBrackets ? `(${written.text})` : written.text;
}

// `left sign right`, or `!value` for not. The right side must hold together more tightly than
// the sign, so `a - (b - c)` keeps its brackets and `(a - b) - c` is written `a - b - c`.
function writeOperator(
  source: CodeSource,
  block: ProjectBlock,
  shape: CodeShape,
  { sign, precedence }: Operator,
): Written {
  const sides = shape.slots.map((slot, index) =>
    writeOperand(source, slotValue(block, slot), precedence + index),
  );
  const text = sides.length === 1 ? `${sign}${sides.join('')}` : sides.join(` ${sign} `);
  return { text, precedence };
}

// Only called after canWriteValue said yes, so the block and its shape are there.
function writeValueBlock(source: CodeSource, id: BlockId): Written {
  const block = source.project.blocks[id];
  const shape = block === undefined ? undefined : source.shapes.byName.get(block.name);
  if (block === undefined || shape?.form !== 'value') throw new Error(`Block ${id} isn't a value`);
  if (shape.operator !== undefined) return writeOperator(source, block, shape, shape.operator);
  const mouths = shape.mouths.map((mouth) => source.writeMouth(block, mouth));
  const args = [...writeArguments(source, block, shape), ...mouths];
  return { text: `mouse.${shape.method}(${args.join(', ')})`, precedence: WHOLE };
}
