import type { ProjectBlock, ProjectSlotValue, TemplateBlock } from '@rbs/plugin-api';
import { catalog } from '../src/catalog';

// Adds the template block and everything in it to the project's blocks, and gives back its id.
function addBlocks(blocks: Record<string, ProjectBlock>, template: TemplateBlock): string {
  const id = `b${Object.keys(blocks).length}`;
  const block: ProjectBlock = { name: template.name };
  blocks[id] = block;
  const slots: Record<string, ProjectSlotValue> = { ...template.slots };
  for (const [slot, plugged] of Object.entries(template.plugged ?? {})) {
    slots[slot] = { block: addBlocks(blocks, plugged) };
  }
  if (Object.keys(slots).length > 0) block.slots = slots;
  for (const [mouth, chain] of Object.entries(template.inside ?? {})) {
    const ids = chain.map((inner) => addBlocks(blocks, inner));
    ids.slice(0, -1).forEach((upper, index) => {
      const upperBlock = blocks[upper];
      if (upperBlock !== undefined) upperBlock.next = ids[index + 1];
    });
    block.inside = { ...block.inside, [mouth]: ids[0] ?? '' };
  }
  return id;
}

async function listStartBlocks(): Promise<Set<string>> {
  const starts = new Set<string>();
  for (const entry of catalog) {
    const { blocks = [] } = await entry.load();
    for (const block of blocks) {
      if (block.shape === 'start') starts.add(`${entry.info.name}.${block.name}`);
    }
  }
  return starts;
}

/** A project file with each example as a stack, in a Start block so Play runs it, unless it starts a stack itself. */
export async function projectOfExamples(examples: readonly TemplateBlock[]): Promise<string> {
  const starts = await listStartBlocks();
  const blocks: Record<string, ProjectBlock> = {};
  const stacks = examples.map((example) => {
    const top = starts.has(example.name)
      ? example
      : { name: 'logic.start', inside: { do: [example] } };
    return { top: addBlocks(blocks, top), x: 0, y: 0 };
  });
  return JSON.stringify({
    format: 1,
    id: 'p_example',
    title: '',
    created: '',
    modified: '',
    app: '0.1.0',
    plugins: catalog.map((entry) => ({ name: entry.info.name, version: entry.info.version })),
    settings: {},
    pluginData: {},
    assets: [],
    stacks,
    blocks,
  });
}
