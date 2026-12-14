import { isList } from '@rbs/plugin-api';
import type { BlockId, Project, ProjectBlock } from '@rbs/plugin-api';
import type { CodeShape } from './code-shape';
import { findCodeShape } from './code-shapes';
import { pluggedId, writeSlotValue } from './write-value';

/** Every block plugged into a block's slots, in any order. */
function listPlugged(block: ProjectBlock): BlockId[] {
  return Object.values(block.slots ?? {}).flatMap((value) => {
    const items = isList(value) ? value : [value];
    return items.flatMap((item) => pluggedId(item) ?? []);
  });
}

// A block with its own saved data keeps more than its slots, which code can't hold.
function hasOnlySlots(block: ProjectBlock): boolean {
  return block.data === undefined;
}

/** Whether a value block, and every block plugged into it, has a code shape. */
function canWriteValue(project: Project, id: BlockId): boolean {
  const block = project.blocks[id];
  if (block === undefined || !hasOnlySlots(block)) return false;
  if (findCodeShape(block.name)?.form !== 'value') return false;
  return listPlugged(block).every((plugged) => canWriteValue(project, plugged));
}

/** Whether a block that isn't a value can be written as code, with every block plugged into it. */
export function canWriteStatement(project: Project, block: ProjectBlock): boolean {
  const shape = findCodeShape(block.name);
  if (shape === undefined || shape.form === 'value' || !hasOnlySlots(block)) return false;
  return listPlugged(block).every((plugged) => canWriteValue(project, plugged));
}

/** A block's slot values as JavaScript, in the shape's order. An unsaved slot gives its default. */
export function writeArguments(project: Project, block: ProjectBlock, shape: CodeShape): string[] {
  return shape.slots.map((slot) =>
    writeSlotValue(block.slots?.[slot.name] ?? slot.default, (id) => writeValueBlock(project, id)),
  );
}

// Only called after canWriteValue said yes, so the block and its shape are there.
function writeValueBlock(project: Project, id: BlockId): string {
  const block = project.blocks[id];
  const shape = block === undefined ? undefined : findCodeShape(block.name);
  if (block === undefined || shape?.form !== 'value') throw new Error(`Block ${id} isn't a value`);
  return `mouse.${shape.method}(${writeArguments(project, block, shape).join(', ')})`;
}
