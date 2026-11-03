import { listTemplateBlocks } from '@rbs/kernel';
import type { Registry } from '@rbs/kernel';
import type { BlockId, Project, ProjectBlock, TemplateBlock } from '@rbs/plugin-api';
import { makeNewBlock } from './block-steps';
import type { MovingBlocks } from './moving-blocks';

type Building = {
  registry: Pick<Registry, 'blocks'>;
  project: Project;
  made: Record<BlockId, ProjectBlock>;
};

// A block with its slots' defaults, as a palette gives it, with an id free in the project and among the blocks made so far.
function makeOneBlock(building: Building, name: string) {
  const definition = building.registry.blocks.get(name);
  if (definition === undefined) throw new Error(`There is no block called ${name}`);
  let loose = makeNewBlock(name, definition, building.project);
  while (loose.top in building.made) loose = makeNewBlock(name, definition, building.project);
  const block = loose.blocks[loose.top];
  if (block === undefined) throw new Error(`The new block ${name} went missing`);
  return { id: loose.top, block };
}

// Built from the bottom up, so each block knows the one below it. Gives back the chain's top.
function buildChain(building: Building, chain: readonly TemplateBlock[]): BlockId | undefined {
  let below: BlockId | undefined;
  for (const template of chain.toReversed()) below = buildBlock(building, template, below);
  return below;
}

// The template's slot values go over the defaults; plugged blocks and mouths are built the same way.
function buildBlock(building: Building, template: TemplateBlock, next?: BlockId): BlockId {
  const { id, block } = makeOneBlock(building, template.name);
  building.made[id] = block;
  const slots = { ...block.slots, ...template.slots };
  for (const [slot, plugged] of Object.entries(template.plugged ?? {})) {
    slots[slot] = { block: buildBlock(building, plugged) };
  }
  if (Object.keys(slots).length > 0) block.slots = slots;
  for (const [mouth, chain] of Object.entries(template.inside ?? {})) {
    const top = buildChain(building, chain);
    if (top !== undefined) block.inside = { ...block.inside, [mouth]: top };
  }
  if (next !== undefined) block.next = next;
  return id;
}

/** A stack of template blocks, like a block's example, as new blocks with new ids. Undefined while a block it uses is off (04 §3). */
export function stackToMoving(
  registry: Pick<Registry, 'blocks'>,
  project: Project,
  top: TemplateBlock,
): MovingBlocks | undefined {
  const names = listTemplateBlocks(top).map((block) => block.name);
  if (!names.every((name) => registry.blocks.has(name))) return undefined;
  const building = { registry, project, made: {} };
  const topId = buildBlock(building, top);
  return { kind: 'new', top: topId, blocks: building.made };
}

/** A template as new blocks with new ids, to drag or add like a palette block. Undefined while a block it uses is off (04 §11.2). */
export function templateToMoving(
  registry: Pick<Registry, 'blocks' | 'templates'>,
  project: Project,
  templateFullName: string,
): MovingBlocks | undefined {
  const template = registry.templates.get(templateFullName);
  if (template === undefined) return undefined;
  return stackToMoving(registry, project, template.block);
}
