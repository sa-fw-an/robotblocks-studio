import { expect, test } from 'vitest';
import type { CodeShapes } from '../code-shape';
import { CODE_SHAPES } from '../code-shapes';
import { listExamples } from '../list-examples';

test('a new code shape shows in the list under the plugin that owns its block', () => {
  const shapes: CodeShapes = {
    'sea.swim': {
      method: 'swim',
      form: 'call',
      slots: [{ name: 'meters', type: 'number', default: 5 }],
      mouths: [],
    },
  };

  expect(listExamples(shapes, '')).toEqual([{ plugin: 'sea', examples: ['await mouse.swim(5);'] }]);
});

test('every code shape gives one example', () => {
  const groups = listExamples(CODE_SHAPES, '');

  const count = groups.reduce((total, group) => total + group.examples.length, 0);
  expect(count).toBe(Object.keys(CODE_SHAPES).length);
});

test('blocks written as plain JavaScript show their JavaScript', () => {
  const logic = listExamples(CODE_SHAPES, '').find((group) => group.plugin === 'logic');

  expect(logic?.examples).toContain('for (let i = 0; i < 4; i++) { … }');
  expect(logic?.examples).toContain('if (false) { … } else { … }');
});

test('a value block shows without await, since it goes inside another block', () => {
  const turtle = listExamples(CODE_SHAPES, 'mouse.x(');

  expect(turtle).toEqual([{ plugin: 'turtle', examples: ['mouse.x()'] }]);
});

test('a search keeps only the examples that hold it, in any case', () => {
  expect(listExamples(CODE_SHAPES, 'PENUP')).toEqual([
    { plugin: 'turtle', examples: ['await mouse.penUp();'] },
  ]);
});
