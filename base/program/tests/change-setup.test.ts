import { expect, test } from 'vitest';
import type { EditStep } from '@rbs/plugin-api';
import { createProgram } from '../src/index';
import { makeSetup, makeSmallProgram } from './test-setup';

const SET_TIMES_TO_5: EditStep = {
  label: 'Change value',
  source: 'user',
  changes: [{ kind: 'setSlot', id: 'b2', slot: 'times', before: 4, after: 5 }],
  focus: ['b2'],
};

function setupWithNoPlugins() {
  const { setup } = makeSetup([]);
  return { ...setup, findBlock: () => undefined };
}

test('a new setup keeps the project and its undo history (03 §11.2)', () => {
  const { program } = makeSmallProgram();
  program.apply(SET_TIMES_TO_5);
  const blocksBefore = program.read().blocks;

  program.changeSetup(setupWithNoPlugins());

  expect(program.read().blocks).toBe(blocksBefore);
  program.undo();
  expect(program.read().blocks.b2?.slots).toEqual({ times: 4 });
});

test('blocks of a plugin the new setup lacks still save, with their plugin listed (05 §9.2)', () => {
  const { program } = makeSmallProgram();
  const savedBefore = program.save();

  program.changeSetup(setupWithNoPlugins());

  expect(program.save()).toBe(savedBefore);
});

test('a plugin the project uses stays listed after the new setup turns it off (05 §9.2)', () => {
  const { setup } = makeSetup();
  const program = createProgram(setup, { ...makeSmallProgram().program.read(), plugins: [] });

  program.changeSetup(setupWithNoPlugins());

  expect(program.read().plugins).toEqual([{ name: 'logic', version: 1 }]);
});

test('the new setup carries the messages the Program sends', () => {
  const { program } = makeSmallProgram();
  const { setup, sent } = makeSetup();

  program.changeSetup(setup);
  program.apply(SET_TIMES_TO_5);

  expect(sent.map((message) => message.name)).toEqual(['program.changed']);
});
