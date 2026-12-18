import type { BlockId, Project, ProjectBlock } from '@rbs/plugin-api';
import type { CodeShapes } from '../code-shapes';
import { makeProject } from './make-project';

// The block put in each mouth, so no mouth is empty.
const FILLER: ProjectBlock = { name: 'turtle.clear' };

function blockWithDefaults(
  shapes: CodeShapes,
  name: string,
  id: BlockId,
  blocks: Record<BlockId, ProjectBlock>,
) {
  const shape = shapes.byName.get(name);
  const block: ProjectBlock = { name };
  if (shape === undefined) return block;
  if (shape.slots.length > 0) {
    block.slots = Object.fromEntries(shape.slots.map((slot) => [slot.name, slot.default]));
  }
  shape.mouths.forEach((mouth, index) => {
    const filler = `${id}-${String(index)}`;
    blocks[filler] = FILLER;
    block.inside = { ...block.inside, [mouth]: filler };
  });
  return block;
}

/** A project with one stack for each block in `shapes`, its slots saved with their defaults; a value block sits in a print. */
export function everyShapeProject(shapes: CodeShapes): Project {
  const blocks: Record<BlockId, ProjectBlock> = {};
  const tops = [...shapes.byName.keys()].map((name, index) => {
    const id = `b${String(index)}`;
    blocks[id] = blockWithDefaults(shapes, name, id, blocks);
    if (shapes.byName.get(name)?.form !== 'value') return id;
    blocks[`${id}-print`] = { name: 'logic.print', slots: { value: { block: id } } };
    return `${id}-print`;
  });
  return makeProject(blocks, tops);
}
