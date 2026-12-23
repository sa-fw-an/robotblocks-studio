import { expect, test } from 'vitest';
import type { Project, Stack } from '@rbs/plugin-api';
import type { StackLayout } from '../src/editor/layout-types';
import { makeTidyStep } from '../src/editor/tidy-up';
import { makeToyProject } from './editor-test-base';

const SIZE = { width: 200, height: 300 };

function makeStacks(stacks: Stack[]): Project {
  return makeToyProject(
    Object.fromEntries(stacks.map(({ top }) => [top, { name: 'toy.step' }])),
    stacks,
  );
}

// Where every stack stands after a tidy.
function tidy(project: Project): Project {
  const layouts: StackLayout[] = project.stacks.map((stack) => ({
    ...stack,
    ...SIZE,
    boxes: [],
    pieces: [],
  }));
  const moved = new Map<string, { x: number; y: number }>();
  for (const change of makeTidyStep(project, layouts).changes) {
    if (change.kind === 'moveStack') moved.set(change.top, change.after);
  }
  const stacks = project.stacks.map((stack) => ({ ...stack, ...moved.get(stack.top) }));
  return { ...project, stacks };
}

test('scattered stacks go into columns with a gap between them', () => {
  const messy = makeStacks([
    { top: 'a', x: 13, y: -70 },
    { top: 'b', x: 30, y: 90 },
    { top: 'c', x: 900, y: 5 },
  ]);

  expect(tidy(messy).stacks).toEqual([
    { top: 'a', x: 40, y: 40 },
    { top: 'b', x: 40, y: 380 },
    { top: 'c', x: 280, y: 40 },
  ]);
});

test('tidying a second time moves nothing', () => {
  const names = ['a', 'b', 'c', 'd', 'e', 'f'];
  const once = tidy(makeStacks(names.map((top, index) => ({ top, x: index * 7, y: index * 90 }))));

  expect(new Set(once.stacks.map(({ x }) => x)).size).toBe(3);
  expect(tidy(once)).toEqual(once);
});
