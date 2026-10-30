import { expect, test } from 'vitest';
import { createProgram } from '../src/index';
import { makeProject, makeSetup } from './test-setup';

function programWith(blocks: Parameters<typeof makeProject>[0]) {
  const { setup } = makeSetup();
  return createProgram(setup, makeProject(blocks, [{ top: 'b1', x: 0, y: 0 }]));
}

test('findSlotValues gives every value typed into slots of that type, each once', () => {
  const program = programWith({
    b1: { name: 'logic.print', slots: { words: 'hi' }, next: 'b2' },
    b2: { name: 'logic.print', slots: { words: 'there' }, next: 'b3' },
    b3: { name: 'logic.print', slots: { words: 'hi' } },
  });

  expect(program.findSlotValues('text')).toEqual(['hi', 'there']);
});

test('a slot with no saved value counts with its default', () => {
  const program = programWith({ b1: { name: 'logic.print' } });

  expect(program.findSlotValues('text')).toEqual(['hello']);
});

test('an empty slot is left out, because it holds no value', () => {
  const program = programWith({ b1: { name: 'logic.print', slots: { words: null } } });

  expect(program.findSlotValues('text')).toEqual([]);
});

test('a plugged block is left out, because its value is only known when it runs', () => {
  const program = programWith({
    b1: { name: 'logic.repeat', slots: { times: { block: 'b2' } } },
    b2: { name: 'logic.random', slots: { from: 1, to: 6 } },
  });

  expect(program.findSlotValues('number')).toEqual([1, 6]);
});

test('each item of a slot that grows is found', () => {
  const program = programWith({ b1: { name: 'logic.sum', slots: { items: [3, 5] } } });

  expect(program.findSlotValues('number')).toEqual([3, 5]);
});
