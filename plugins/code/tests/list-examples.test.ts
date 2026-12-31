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

test('a block shows as it is written: plain JavaScript, a sign, or a value with no await', () => {
  const logic = listExamples(SHAPES, '').find((group) => group.plugin === 'logic');

  expect(logic?.examples).toContain('for (let i = 0; i < 4; i++) { … }');
  expect(logic?.examples).toContain('if (false) { … } else { … }');
  expect(logic?.examples).toEqual(expect.arrayContaining(['1 + 1', '0 < 0', '!false']));
  expect(listExamples(SHAPES, 'mouse.x(')).toEqual([{ plugin: 'turtle', examples: ['mouse.x()'] }]);
});

test('a search keeps only the examples that hold it, in any case', () => {
  expect(listExamples(SHAPES, 'PENUP')).toEqual([
    { plugin: 'turtle', examples: ['await mouse.penUp();'] },
  ]);
});
