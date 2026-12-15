import { expect, test } from 'vitest';
import type { Change, EditStep } from '@rbs/plugin-api';
import { makeSmallProgram } from './test-setup';

function stepOf(changes: Change[]): EditStep {
  return { label: 'Edit', source: 'tool', changes, focus: [] };
}

test('setting a number slot to words is refused, as opening the project would reset it', () => {
  const { program } = makeSmallProgram();

  expect(() => {
    program.apply(stepOf([{ kind: 'setSlot', id: 'b2', slot: 'times', before: 4, after: 'four' }]));
  }).toThrow("Slot times of block b2 can't hold");
  expect(program.read().blocks.b2?.slots?.times).toBe(4);
});

test('adding a block whose slot holds the wrong kind of value is refused', () => {
  const { program } = makeSmallProgram();
  const changes: Change[] = [
    { kind: 'addBlock', id: 'b9', block: { name: 'logic.repeat', slots: { times: true } } },
    { kind: 'addStack', index: 1, stack: { top: 'b9', x: 0, y: 0 } },
  ];

  expect(() => {
    program.apply(stepOf(changes));
  }).toThrow("Slot times of block b9 can't hold");
});

test('an empty slot still fits a slot of a block that is not plain', () => {
  const { program } = makeSmallProgram();
  program.apply(stepOf([{ kind: 'setSlot', id: 'b2', slot: 'times', before: 4, after: null }]));

  expect(program.read().blocks.b2?.slots?.times).toBe(null);
});
