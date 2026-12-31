import { defineBlock } from '@rbs/plugin-api';
import type { Project } from '@rbs/plugin-api';
import type { Spot } from '../src/index';
import { expect, test } from 'vitest';
import { listMisplacedBlocks } from '../src/editor/belongs-inside';
import { makeDeleteStep } from '../src/editor/block-steps';
import { makeMoveStep } from '../src/editor/move-step';
import type { MovingBlocks } from '../src/editor/moving-blocks';
import { findSpots } from '../src/editor/spots';
import { makeToyProject, makeToyWorld } from './editor-test-base';

// start → [a1, a2, a3]; a loose step b1; a loose plus p1 and a step c1 with plus p2 in its slot.
function makeStartProject(): Project {
  return makeToyProject(
    {
      go: { name: 'toy.start', inside: { do: 'a1' } },
      a1: { name: 'toy.step', slots: { far: 1 }, next: 'a2' },
      a2: { name: 'toy.step', slots: { far: 2 }, next: 'a3' },
      a3: { name: 'toy.step', slots: { far: 3 } },
      b1: { name: 'toy.step', slots: { far: 9 } },
      p1: { name: 'toy.plus', slots: { left: 1, right: 1 } },
      c1: { name: 'toy.step', slots: { far: { block: 'p2' } } },
      p2: { name: 'toy.plus', slots: { left: 2, right: 2 } },
      r1: { name: 'toy.repeat', slots: { times: 4 } },
    },
    [
      { top: 'go', x: 0, y: 0 },
      { top: 'b1', x: 300, y: 0 },
      { top: 'p1', x: 300, y: 100 },
      { top: 'c1', x: 300, y: 200 },
      { top: 'r1', x: 300, y: 300 },
    ],
  );
}

function existing(block: string, justThis = false): MovingBlocks {
  return { kind: 'existing', block, justThis };
}

async function moveAndApply(moving: MovingBlocks, spot: Spot) {
  const world = await makeToyWorld(makeStartProject());
  const step = makeMoveStep(world.program.read(), world.kernel.registry, moving, spot);
  if (step !== undefined) world.program.apply(step);
  return { ...world, step, project: world.program.read() };
}

test('dropping between two blocks puts the lower blocks under the moving ones', async () => {
  const { project } = await moveAndApply(existing('b1'), { kind: 'next', block: 'a1' });

  expect(project.blocks.a1?.next).toBe('b1');
  expect(project.blocks.b1?.next).toBe('a2');
  expect(project.stacks.map((stack) => stack.top)).not.toContain('b1');
});

test('dragging a block from the middle takes every block below it', async () => {
  const { project } = await moveAndApply(existing('a2'), { kind: 'newStack', x: 50, y: 400 });

  expect(project.blocks.a1?.next).toBeUndefined();
  expect(project.blocks.a2?.next).toBe('a3');
  expect(project.stacks.at(-1)).toEqual({ top: 'a2', x: 50, y: 400 });
});

test('moving just this block leaves the blocks below it in its place', async () => {
  const { project } = await moveAndApply(existing('a2', true), { kind: 'newStack', x: 50, y: 400 });

  expect(project.blocks.a1?.next).toBe('a3');
  expect(project.blocks.a2?.next).toBeUndefined();
});

test('moving just the top block of a stack leaves the blocks below it as a stack', async () => {
  const { program, kernel } = await moveAndApply(existing('a2'), {
    kind: 'newStack',
    x: 0,
    y: 400,
  });

  const spot: Spot = { kind: 'newStack', x: 500, y: 400 };
  const step = makeMoveStep(program.read(), kernel.registry, existing('a2', true), spot);
  if (step !== undefined) program.apply(step);

  expect(program.read().blocks.a2?.next).toBeUndefined();
  expect(program.read().stacks.map((stack) => stack.top)).toEqual(
    expect.arrayContaining(['a2', 'a3']),
  );
});

test('a value can move from one item of a list to another', async () => {
  const project = makeToyProject(
    {
      s1: { name: 'toy.sum', slots: { items: [{ block: 'p1' }, 5] } },
      p1: { name: 'toy.plus' },
    },
    [{ top: 's1', x: 0, y: 0 }],
  );
  const { program, kernel } = await makeToyWorld(project);
  const spot: Spot = { kind: 'slot', block: 's1', slot: 'items', index: 1 };

  const step = makeMoveStep(program.read(), kernel.registry, existing('p1'), spot);
  if (step !== undefined) program.apply(step);

  expect(program.read().blocks.s1?.slots?.items).toEqual([null, { block: 'p1' }]);
});

test('dropping blocks back on the spot they came from makes no edit step', async () => {
  const { step } = await moveAndApply(existing('a2'), { kind: 'next', block: 'a1' });

  expect(step).toBeUndefined();
});

test('moving a whole stack on empty space keeps its place in the stack order', async () => {
  const { step, project } = await moveAndApply(existing('b1'), { kind: 'newStack', x: 9, y: 9 });

  expect(step?.changes).toEqual([
    { kind: 'moveStack', top: 'b1', before: { x: 300, y: 0 }, after: { x: 9, y: 9 } },
  ]);
  expect(project.stacks[1]).toEqual({ top: 'b1', x: 9, y: 9 });
});

test('a value dropped on a full slot pushes the old value out to a loose stack', async () => {
  const { project } = await moveAndApply(existing('p1'), {
    kind: 'slot',
    block: 'c1',
    slot: 'far',
  });

  expect(project.blocks.c1?.slots?.far).toEqual({ block: 'p1' });
  expect(project.stacks.map((stack) => stack.top)).toContain('p2');
});

test('a value pulled out of a slot leaves the slot empty', async () => {
  const { project } = await moveAndApply(existing('p2'), { kind: 'newStack', x: 0, y: 500 });

  expect(project.blocks.c1?.slots?.far).toBeNull();
});

test('a value deleted from a slot leaves the slot empty, and undo puts it back', async () => {
  const world = await makeToyWorld(makeStartProject());
  world.program.apply(makeDeleteStep(world.program.read(), existing('p2')));

  expect(world.program.read().blocks.c1?.slots?.far).toBeNull();
  world.program.undo();
  expect(world.program.read()).toEqual(makeStartProject());
});

test('a Start dropped above a loose stack takes that stack into its mouth', async () => {
  const moving: MovingBlocks = { kind: 'new', top: 'n1', blocks: { n1: { name: 'toy.start' } } };

  const { project } = await moveAndApply(moving, { kind: 'aboveStack', top: 'b1' });

  expect(project.blocks.n1?.inside?.do).toBe('b1');
  expect(project.stacks[1]).toEqual({ top: 'n1', x: 300, y: 0 });
});

test('one drag is one undo step', async () => {
  const world = await moveAndApply(existing('a2'), { kind: 'mouth', block: 'r1', mouth: 'do' });

  world.program.undo();

  expect(world.program.read()).toEqual(makeStartProject());
  expect(world.program.canUndo()).toBe(false);
});

test('a "belongs inside" block snaps with a warning', async () => {
  const world = await makeToyWorld(makeStartProject());
  const tag: MovingBlocks = { kind: 'new', top: 't1', blocks: { t1: { name: 'toy.tag' } } };
  const project = world.program.read();
  const spot: Spot = { kind: 'next', block: 'a1' };
  expect(findSpots(project, world.kernel.registry, tag, { x: 0, y: 0 })).toContainEqual(spot);

  const step = makeMoveStep(project, world.kernel.registry, tag, spot);
  if (step !== undefined) world.program.apply(step);

  expect(listMisplacedBlocks(world.program.read(), world.kernel.registry)).toEqual(new Set(['t1']));
});

test('a "belongs inside" block inside the block it belongs in gets no warning', async () => {
  const world = await makeToyWorld(makeStartProject());
  const tag: MovingBlocks = { kind: 'new', top: 't1', blocks: { t1: { name: 'toy.tag' } } };
  const spot: Spot = { kind: 'mouth', block: 'r1', mouth: 'do' };

  const step = makeMoveStep(world.program.read(), world.kernel.registry, tag, spot);
  if (step !== undefined) world.program.apply(step);

  expect(listMisplacedBlocks(world.program.read(), world.kernel.registry).size).toBe(0);
});

test('a "belongs inside" block inside a tool block gets no warning', async () => {
  const world = await makeToyWorld(makeStartProject());
  const opener = defineBlock({
    name: 'opener',
    palette: 'moves',
    shape: 'start',
    trigger: 'tool',
    tool: 'net',
  });
  const { blocks } = world.kernel.registry;
  const registry = {
    ...world.kernel.registry,
    blocks: new Map([...blocks, ['toy.opener', opener]]),
  };
  const tool: MovingBlocks = {
    kind: 'new',
    top: 'o1',
    blocks: { o1: { name: 'toy.opener', inside: { do: 't1' } }, t1: { name: 'toy.tag' } },
  };

  const spot: Spot = { kind: 'newStack', x: 600, y: 0 };
  const step = makeMoveStep(world.program.read(), registry, tool, spot);
  if (step !== undefined) world.program.apply(step);

  expect(world.program.read().blocks.o1?.inside?.do).toBe('t1');
  expect(listMisplacedBlocks(world.program.read(), registry).size).toBe(0);
});
