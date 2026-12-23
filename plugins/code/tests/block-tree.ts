import { isList } from '@rbs/plugin-api';
import type { BlockId, PlainValue, Project, ProjectSlotValue } from '@rbs/plugin-api';
import type { CodeShapes } from '../code-shapes';
import type { ReadBlock, ReadItem, ReadSlot } from '../read-block';
import { pluggedId } from '../write-value';

type CodeSource = { project: Project; shapes: CodeShapes };

/** A block as a plain tree, with its plugged blocks and mouths inside, and no ids, to compare blocks. */
export type BlockTree = {
  name: string;
  slots: Record<string, TreeValue>;
  inside: Record<string, BlockTree[]>;
  collapsed?: true;
};
type TreeValue = PlainValue | BlockTree | TreeValue[];

function treeValue(source: CodeSource, value: ProjectSlotValue): TreeValue {
  const plugged = pluggedId(value);
  if (plugged !== undefined) return treeOf(source, plugged);
  return isList(value) ? value.map((item) => treeValue(source, item)) : value;
}

function chainOf(source: CodeSource, first: BlockId | undefined): BlockTree[] {
  const chain: BlockTree[] = [];
  for (let id = first; id !== undefined; id = source.project.blocks[id]?.next)
    chain.push(treeOf(source, id));
  return chain;
}

// A project block as a tree. A slot that isn't saved holds its default, as the block gets it.
function treeOf(source: CodeSource, id: BlockId): BlockTree {
  const block = source.project.blocks[id];
  if (block === undefined) throw new Error(`No block ${id}`);
  const shape = source.shapes.byName.get(block.name);
  if (shape === undefined) throw new Error(`No code shape for ${block.name}`);
  const slots: Record<string, TreeValue> = {};
  for (const slot of shape.slots) {
    const saved = block.slots?.[slot.name];
    slots[slot.name] = treeValue(source, saved === undefined ? slot.default : saved);
  }
  const inside: Record<string, BlockTree[]> = {};
  for (const mouth of shape.mouths) inside[mouth] = chainOf(source, block.inside?.[mouth]);
  const tree: BlockTree = { name: block.name, slots, inside };
  if (block.collapsed === true) tree.collapsed = true;
  return tree;
}

/** Every stack of a project as a list of trees, top to bottom. */
export function stacksOf(project: Project, shapes: CodeShapes): BlockTree[][] {
  return project.stacks.map((stack) => chainOf({ project, shapes }, stack.top));
}

function readItemTree(item: ReadItem): TreeValue {
  return 'plain' in item ? item.plain : readTree(item.block);
}

function readSlotTree(slot: ReadSlot): TreeValue {
  return 'list' in slot ? slot.list.map(readItemTree) : readItemTree(slot);
}

/** A block read from code as a tree. */
export function readTree(block: ReadBlock): BlockTree {
  const slots = Object.fromEntries(
    Object.entries(block.slots).map(([name, slot]) => [name, readSlotTree(slot)]),
  );
  const inside = Object.fromEntries(
    Object.entries(block.inside).map(([mouth, chain]) => [mouth, chain.map(readTree)]),
  );
  const tree: BlockTree = { name: block.name, slots, inside };
  if (block.collapsed === true) tree.collapsed = true;
  return tree;
}
