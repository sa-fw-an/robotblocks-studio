import { expect, test } from 'vitest';
import type { BlockDefinition } from '@rbs/plugin-api';
import { listExamples } from '../list-examples';
import { shapesOf, testShapes } from './test-blocks';

const SHAPES = testShapes();

test('a new code shape shows in the list under the plugin that owns its block', () => {
  const swim: BlockDefinition = {
    name: 'swim',
    palette: 'sea',
    shape: 'command',
    slots: { meters: { type: 'number', default: 5 } },
  };
  const shapes = shapesOf(new Map([['sea.swim', swim]]));

  expect(listExamples(shapes, '')).toEqual([{ plugin: 'sea', examples: ['await mouse.swim(5);'] }]);
});

test('every code shape gives one example', () => {
  const groups = listExamples(SHAPES, '');

  const count = groups.reduce((total, group) => total + group.examples.length, 0);
  expect(count).toBe(SHAPES.byName.size);
});

test('blocks written as plain JavaScript show their JavaScript', () => {
  const logic = listExamples(SHAPES, '').find((group) => group.plugin === 'logic');

  expect(logic?.examples).toContain('for (let i = 0; i < 4; i++) { … }');
  expect(logic?.examples).toContain('if (false) { … } else { … }');
});

test('a value block shows without await, since it goes inside another block', () => {
  const turtle = listExamples(SHAPES, 'mouse.x(');

  expect(turtle).toEqual([{ plugin: 'turtle', examples: ['mouse.x()'] }]);
});

test('a search keeps only the examples that hold it, in any case', () => {
  expect(listExamples(SHAPES, 'PENUP')).toEqual([
    { plugin: 'turtle', examples: ['await mouse.penUp();'] },
  ]);
});

test('a block written as a sign shows its sign', () => {
  const logic = listExamples(SHAPES, '').find((group) => group.plugin === 'logic');

  expect(logic?.examples).toEqual(expect.arrayContaining(['1 + 1', '0 < 0', '!false']));
});
