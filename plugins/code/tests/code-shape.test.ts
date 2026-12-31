import type { BlockDefinition } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { makeCodeShape } from '../code-shape';
import { readCode } from '../read-code';
import { shapesOf } from './test-blocks';

const PICK: BlockDefinition = {
  name: 'pick',
  palette: 'test',
  shape: 'command',
  slots: { side: { type: 'dropdown', default: 'left', options: ['left', 'right'] } },
};

function inStack(line: string): string {
  return `async function stack1(mouse) {\n  ${line}\n}`;
}

test('a block whose own default does not fit its slot has no code shape, so it is never written', () => {
  const block: BlockDefinition = { ...PICK, slots: { file: { type: 'file', default: '' } } };

  expect(makeCodeShape('test.pick', block)).toBeUndefined();
});

test('a dropdown slot takes only one of its options, as opening a project file checks', () => {
  const shapes = shapesOf(new Map([['test.pick', PICK]]));

  expect(readCode(inStack("await mouse.pick('up');"), shapes)).toMatchObject({
    problem: { key: 'problems.notFit' },
  });
});

test("with the plugin of repeat off, a for loop is a word the code can't read", () => {
  expect(readCode(inStack('for (let i = 0; i < 4; i++) {}'), shapesOf(new Map()))).toMatchObject({
    problem: { key: 'problems.unexpected', marks: { text: 'for' } },
  });
});

test('two blocks written with one method stop the Code tool with a clear error', () => {
  const twins = new Map([
    ['test.pick', PICK],
    ['other.pick', PICK],
  ]);

  expect(() => shapesOf(twins)).toThrow('test.pick and other.pick are both written as mouse.pick');
});
