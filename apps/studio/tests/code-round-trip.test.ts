import type { Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { codeShapesOf } from '../../../plugins/code/code-shapes';
import { replaceStacksStep } from '../../../plugins/code/code-step';
import { isStackSilent } from '../../../plugins/music/stack-sound';
import { makeProject } from '../../../plugins/code/tests/make-project';
import { readCode } from '../../../plugins/code/read-code';
import { CANT_SHOW_MARK, writeCode } from '../../../plugins/code/write-code';
import { readTree, stacksOf } from '../../../plugins/code/tests/block-tree';
import { everyShapeProject } from '../../../plugins/code/tests/every-shape';
import { catalog } from '../src/catalog';
import { readExampleFile, readExampleList } from './example-base';
import { startTestBase } from './test-base';
import type { TestBase } from './test-base';

const OWNERS = ['logic', 'stage', 'turtle', 'sound', 'music', 'drums', 'code'];
const EVERY_PLUGIN = catalog.map((entry) => entry.info.name);
// Starting every plugin, and opening and remaking every example, takes a while on a busy computer.
const EVERY_EXAMPLE_TIMEOUT = 120_000;

function shapesOf(base: TestBase) {
  return codeShapesOf(base.kernel.apiFor('code').blocks);
}

function codeOf(base: TestBase, project: Project): string {
  return writeCode(project, shapesOf(base), "can't show")
    .map((line) => line.text)
    .join('\n');
}

// Reads the project's own code back and swaps its stacks for the blocks read, as Make blocks does.
function makeBlocksFromCode(base: TestBase): void {
  const read = readCode(codeOf(base, base.program.read()), shapesOf(base));
  if ('problem' in read) throw read.problem;
  const project = base.program.read();
  const tops = project.stacks.map((stack) => stack.top);
  base.program.apply(replaceStacksStep(project, read.stacks, tops, 'code.steps.makeBlocks'));
}

function openProjectData(base: TestBase, project: Project): void {
  base.program.open(JSON.stringify(project));
}

test(
  'every block with a code shape, holding its defaults, goes to code and reads back as the same block',
  async () => {
    const base = await startTestBase(EVERY_PLUGIN);
    const shapes = shapesOf(base);
    const project = everyShapeProject(shapes);

    const read = readCode(codeOf(base, project), shapes);
    if ('problem' in read) throw read.problem;

    expect(read.stacks.map((stack) => stack.blocks.map(readTree))).toEqual(
      stacksOf(project, shapes),
    );
  },
  EVERY_EXAMPLE_TIMEOUT,
);

test('code made into blocks in the real program writes the same code again, and one undo brings the old blocks back', async () => {
  const base = await startTestBase(EVERY_PLUGIN);
  openProjectData(base, everyShapeProject(shapesOf(base)));
  const before = base.program.read();

  makeBlocksFromCode(base);
  expect(codeOf(base, base.program.read())).toBe(codeOf(base, before));
  base.program.undo();

  expect(base.program.read()).toEqual(before);
});

test(
  'every example the code view can show fully goes from blocks to code to blocks and back to the same code',
  async () => {
    const base = await startTestBase(EVERY_PLUGIN);
    const shown = readExampleList().filter((example) => {
      base.program.open(readExampleFile(example.file));
      const code = codeOf(base, base.program.read());
      if (code.includes(CANT_SHOW_MARK)) return false;
      makeBlocksFromCode(base);
      expect({ example: example.file, code: codeOf(base, base.program.read()) }).toEqual({
        example: example.file,
        code,
      });
      return true;
    });

    expect(shown.length).toBeGreaterThanOrEqual(150);
  },
  EVERY_EXAMPLE_TIMEOUT,
);

test('a muted Start stays muted after Make blocks, and the other Start is not', async () => {
  const base = await startTestBase(OWNERS);
  const project = makeProject(
    {
      s1: { name: 'logic.start', slots: { name: '' }, inside: { do: 'c1' } },
      c1: { name: 'turtle.clear' },
      s2: { name: 'logic.start', slots: { name: '' }, inside: { do: 'c2' } },
      c2: { name: 'turtle.clear' },
    },
    ['s1', 's2'],
  );
  openProjectData(base, { ...project, pluginData: { music: { muted: ['s1'], soloed: [] } } });

  makeBlocksFromCode(base);
  makeBlocksFromCode(base);
  const after = base.program.read();

  expect(after.stacks.map((stack) => isStackSilent(after, stack.top))).toEqual([true, false]);
});
