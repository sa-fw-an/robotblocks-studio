import { listTemplateBlocks } from '@rbs/kernel';
import { mouthsOf } from '@rbs/plugin-api';
import type { ProjectBlock, ProjectSlotValue, TemplateBlock } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { catalog } from '../src/catalog';
import { runExample } from './example-base';
import { startTestBase } from './test-base';

// Enough for the beginner blocks of logic, music, drums and turtle (04 §3).
const FEWEST_EXAMPLES = 25;
const VALUE_SHAPES = ['value', 'yes-no'];

const base = await startTestBase(catalog.map((entry) => entry.info.name));
const examples = [...base.kernel.registry.blocks].flatMap(([fullName, definition]) =>
  definition.example === undefined ? [] : [{ fullName, example: definition.example }],
);

// What an example asks for that its blocks don't have: an unknown block, slot or mouth, or a block in the wrong place.
function findProblems(block: TemplateBlock): string[] {
  const definition = base.kernel.registry.blocks.get(block.name);
  if (definition === undefined) return [`no block ${block.name}`];
  const slots = Object.keys({ ...block.slots, ...block.plugged });
  const mouths = Object.keys(block.inside ?? {});
  const plugged = Object.values(block.plugged ?? {});
  const inside = Object.values(block.inside ?? {}).flat();
  const shapeOf = (used: TemplateBlock) => base.kernel.registry.blocks.get(used.name)?.shape ?? '';
  return [
    ...slots.filter((slot) => !(slot in (definition.slots ?? {}))).map((slot) => `no slot ${slot}`),
    ...mouths
      .filter((mouth) => !mouthsOf(definition).includes(mouth))
      .map((mouth) => `no mouth ${mouth}`),
    ...plugged.filter((used) => !VALUE_SHAPES.includes(shapeOf(used))).map((used) => used.name),
    ...inside.filter((used) => VALUE_SHAPES.includes(shapeOf(used))).map((used) => used.name),
  ].map((problem) => `${block.name}: ${problem}`);
}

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

// A project file with the example in a Start block, so Play runs it, unless it starts a stack itself.
function exampleProject(example: TemplateBlock): string {
  const isStart = base.kernel.registry.blocks.get(example.name)?.shape === 'start';
  const top = isStart ? example : { name: 'logic.start', inside: { do: [example] } };
  const blocks: Record<string, ProjectBlock> = {};
  const topId = addBlocks(blocks, top);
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
    stacks: [{ top: topId, x: 0, y: 0 }],
    blocks,
  });
}

test('the beginner blocks have examples to drag out of their help', () => {
  expect(examples.length).toBeGreaterThanOrEqual(FEWEST_EXAMPLES);
});

test.each(examples)('every block, slot and mouth of the $fullName example fits', ({ example }) => {
  expect(listTemplateBlocks(example).flatMap(findProblems)).toEqual([]);
});

test.each(examples)('the $fullName example shows $fullName in use', ({ fullName, example }) => {
  expect(listTemplateBlocks(example).map((block) => block.name)).toContain(fullName);
});

test.each(examples)(
  'the $fullName example opens and runs with no failed block',
  async ({ example }) => {
    const run = await runExample(exampleProject(example));

    expect(run.problems).toEqual([]);
    expect(run.failures).toEqual([]);
  },
);

const soundExamples = examples.filter(({ fullName }) => /^(music|drums)\./.test(fullName));
const drawingExamples = examples.filter(({ fullName }) => fullName.startsWith('turtle.'));

test.each(soundExamples)('the $fullName example plays sound', async ({ example }) => {
  expect((await runExample(exampleProject(example))).noteCount).toBeGreaterThan(0);
});

test.each(drawingExamples)('the $fullName example draws', async ({ example }) => {
  expect((await runExample(exampleProject(example))).drawingCount).toBeGreaterThan(0);
});
