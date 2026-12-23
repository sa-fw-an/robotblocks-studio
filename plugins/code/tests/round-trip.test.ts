import { expect, test } from 'vitest';
import { readCode } from '../read-code';
import { writeCode } from '../write-code';
import { readTree, stacksOf } from './block-tree';
import { everyShapeProject } from './every-shape';
import { makeProject } from './make-project';
import { testShapes } from './test-blocks';

const SHAPES = testShapes();

function textOf(project: ReturnType<typeof makeProject>): string {
  return writeCode(project, SHAPES, "can't show")
    .map((line) => line.text)
    .join('\n');
}

function readTrees(text: string) {
  const read = readCode(text, SHAPES);
  if ('problem' in read) throw read.problem;
  return read.stacks.map((stack) => stack.blocks.map(readTree));
}

test('blocks to code to blocks gives the same blocks, for every block the code view can write', () => {
  const project = everyShapeProject(SHAPES);

  expect(readTrees(textOf(project))).toEqual(stacksOf(project, SHAPES));
});

test('a slot that is not saved comes back holding its default', () => {
  const project = makeProject({ b1: { name: 'turtle.forward' } }, ['b1']);

  expect(readTrees(textOf(project))).toEqual([
    [{ name: 'turtle.forward', slots: { steps: 100 }, inside: {} }],
  ]);
});

test('plugged blocks, lists, objects and quoted text come back as they were', () => {
  const project = makeProject(
    {
      b1: { name: 'logic.do', slots: { name: "it's", inputs: [{ block: 'b2' }, 'a\\b\n', 3] } },
      b2: { name: 'logic.plus', slots: { left: { block: 'b3' }, right: -2.5 } },
      b3: { name: 'logic.get', slots: { name: 'box' } },
      b4: { name: 'music.pitch', slots: { pitch: { name: 'sol', 'odd key': [1, null, true] } } },
    },
    ['b1', 'b4'],
  );

  expect(readTrees(textOf(project))).toEqual(stacksOf(project, SHAPES));
});

test('nested repeats, if-else and while come back as the same blocks', () => {
  const project = makeProject(
    {
      b1: { name: 'logic.start', inside: { do: 'b2' } },
      b2: { name: 'logic.repeat', slots: { times: 3 }, inside: { do: 'b3' } },
      b3: { name: 'logic.repeat', slots: { times: 2 }, inside: { do: 'b4' }, next: 'b5' },
      b4: { name: 'logic.if-else', slots: { test: true }, inside: { then: 'b6' } },
      b5: { name: 'logic.while', slots: { test: { block: 'b7' } } },
      b6: { name: 'turtle.forward', slots: { steps: 10 } },
      b7: { name: 'logic.not', slots: { value: false } },
    },
    ['b1'],
  );

  expect(readTrees(textOf(project))).toEqual(stacksOf(project, SHAPES));
});

test('code a person typed, with comments, other spacing and no semicolons, still reads', () => {
  const trees = readTrees(`
    // my square
    async function square(mouse) {
      for (let n = 0; n < 4; n++) { mouse.forward(50)
        await mouse.right(90) }
    }`);

  expect(trees).toEqual([
    [
      {
        name: 'logic.repeat',
        slots: { times: 4 },
        inside: {
          do: [
            { name: 'turtle.forward', slots: { steps: 50 }, inside: {} },
            { name: 'turtle.right', slots: { degrees: 90 }, inside: {} },
          ],
        },
      },
    ],
  ]);
});

test('a folded block comes back folded, marked at the end of its first line', () => {
  const project = makeProject(
    {
      b1: { name: 'logic.repeat', collapsed: true, inside: { do: 'b2' } },
      b2: { name: 'music.note', collapsed: true, inside: { do: 'b3' } },
      b3: { name: 'turtle.clear' },
    },
    ['b1'],
  );
  const text = textOf(project);

  expect(text).toContain('for (let i = 0; i < 4; i++) { // folded');
  expect(readTrees(text)).toEqual(stacksOf(project, SHAPES));
});

test('an empty slot left by unplugging a block reads back empty', () => {
  const project = makeProject(
    {
      b1: { name: 'turtle.forward', slots: { steps: null }, next: 'b2' },
      b2: { name: 'logic.if', slots: { test: { block: 'v1' } } },
      v1: { name: 'logic.less', slots: { left: null, right: 5 } },
    },
    ['b1'],
  );

  expect(textOf(project)).toContain('mouse.forward(null)');
  expect(readTrees(textOf(project))).toEqual(stacksOf(project, SHAPES));
});

// forward (count { repeat (count { clear }) { pen-up }, clear }) steps
const COUNTING: Parameters<typeof makeProject> = [
  {
    b1: { name: 'turtle.forward', slots: { steps: { block: 'c1' } }, next: 'b2' },
    c1: { name: 'music.note-count-inside', inside: { do: 'r1' } },
    r1: {
      name: 'logic.repeat',
      slots: { times: { block: 'c2' } },
      inside: { do: 'u1' },
      next: 'l1',
    },
    c2: { name: 'music.note-count-inside', inside: { do: 'l2' } },
    u1: { name: 'turtle.pen-up' },
    l1: { name: 'turtle.clear' },
    l2: { name: 'turtle.clear' },
    b2: { name: 'turtle.pen-down' },
  },
  ['b1'],
];

test('a value block with a mouth is written over several lines', () => {
  expect(textOf(makeProject(...COUNTING)).split('\n')).toEqual([
    'async function stack1(mouse) {',
    '  await mouse.forward(mouse.noteCountInside(async () => {',
    '    for (let i = 0; i < mouse.noteCountInside(async () => {',
    '      await mouse.clear();',
    '    }); i++) {',
    '      await mouse.penUp();',
    '    }',
    '    await mouse.clear();',
    '  }));',
    '  await mouse.penDown();',
    '}',
  ]);
});

test('a value block with a mouth comes back with the blocks inside it', () => {
  const project = makeProject(...COUNTING);

  expect(readTrees(textOf(project))).toEqual(stacksOf(project, SHAPES));
});

test.each(['c1', 'r1', 'c2'])('only the folded block comes back folded: %s', (folded) => {
  const [blocks, tops] = structuredClone(COUNTING);
  const block = blocks[folded];
  if (block !== undefined) block.collapsed = true;
  const project = makeProject(blocks, tops);

  expect(readTrees(textOf(project))).toEqual(stacksOf(project, SHAPES));
});
