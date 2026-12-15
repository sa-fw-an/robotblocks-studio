import { isList } from '@rbs/plugin-api';
import type { BlockId, Project, ProjectBlock } from '@rbs/plugin-api';
import type { CodeShape } from './code-shape';
import type { CodeShapes } from './code-shapes';
import { pluggedId, writeSlotValue } from './write-value';

/** Every block plugged into a block's slots, in any order. */
function listPlugged(block: ProjectBlock): BlockId[] {
  return Object.values(block.slots ?? {}).flatMap((value) => {
    const items = isList(value) ? value : [value];
    return items.flatMap((item) => pluggedId(item) ?? []);
  });
}

/** The project being written, and the code shape of each block it may hold. */
export type CodeSource = { project: Project; shapes: CodeShapes };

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

/** A block's slot values as JavaScript, in the shape's order. An unsaved slot gives its default. */
export function writeArguments(
  source: CodeSource,
  block: ProjectBlock,
  shape: CodeShape,
): string[] {
  return shape.slots.map((slot) =>
    writeSlotValue(block.slots?.[slot.name] ?? slot.default, (id) => writeValueBlock(source, id)),
  );
}

// Only called after canWriteValue said yes, so the block and its shape are there.
function writeValueBlock(source: CodeSource, id: BlockId): string {
  const block = source.project.blocks[id];
  const shape = block === undefined ? undefined : source.shapes.byName.get(block.name);
  if (block === undefined || shape?.form !== 'value') throw new Error(`Block ${id} isn't a value`);
  return `mouse.${shape.method}(${writeArguments(source, block, shape).join(', ')})`;
}
