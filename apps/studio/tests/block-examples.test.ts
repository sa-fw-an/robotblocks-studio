import { listTemplateBlocks } from '@rbs/kernel';
import { mouthsOf } from '@rbs/plugin-api';
import type { TemplateBlock } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { catalog } from '../src/catalog';
import { runExample } from './example-base';
import { projectOfExamples } from './example-project';
import { startTestBase } from './test-base';

// Enough for the beginner blocks of logic, music, drums and turtle.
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

test('the beginner blocks have examples to drag out of their help', () => {
  expect(examples.length).toBeGreaterThanOrEqual(FEWEST_EXAMPLES);
});

test('every block, slot and mouth of each example fits, and each shows its own block', () => {
  const problems = examples.flatMap(({ fullName, example }) => {
    const blocks = listTemplateBlocks(example);
    const isShown = blocks.some((block) => block.name === fullName);
    return [...blocks.flatMap(findProblems), ...(isShown ? [] : ['its own block is missing'])].map(
      (problem) => `${fullName}: ${problem}`,
    );
  });

  expect(problems).toEqual([]);
});

test.each(examples)(
  'the $fullName example opens, fails no block, and plays sound or draws',
  async ({ fullName, example }) => {
    const run = await runExample(await projectOfExamples([example]));

    expect(run.problems).toEqual([]);
    expect(run.failures).toEqual([]);
    if (/^(music|drums)\./.test(fullName)) expect(run.noteCount).toBeGreaterThan(0);
    if (fullName.startsWith('turtle.')) expect(run.drawingCount).toBeGreaterThan(0);
  },
);
