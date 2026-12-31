import { expect, test } from 'vitest';
import { FakeFailure } from '../../../base/kernel/tests/run-block';
import calc from '../blocks/calc';
import doBlock from '../blocks/do';
import input from '../blocks/input';
import returnBlock from '../blocks/return';
import { makeFakeWorld, runBlock } from './fake-ctx';

const JUMP_ACTION = { id: 'a1', slots: { name: 'jump' } };

test('do runs the action with that name inside this thread, whatever its case and outer spaces', () => {
  const world = makeFakeWorld({ stacks: { 'logic.action': [JUMP_ACTION] } });
  runBlock(doBlock, world, { name: ' Jump ', inputs: [] });
  expect(world.stackRuns).toEqual(['a1']);
});

test('logic: actions recurse, and each call reads its own inputs', () => {
  const seenInputs: unknown[] = [];
  const world = makeFakeWorld({
    stacks: { 'logic.action': [JUMP_ACTION] },
    stackRuns: {
      a1: () => {
        const count = runBlock(input, world, { number: 1 });
        if (count === 0) return undefined;
        runBlock(doBlock, world, { name: 'jump', inputs: [Number(count) - 1] });
        seenInputs.push(runBlock(input, world, { number: 1 }));
        return undefined;
      },
    },
  });

  runBlock(doBlock, world, { name: 'jump', inputs: [2] });

  expect(seenInputs).toEqual([1, 2]);
});

test.each<[string, number[], number]>([
  ["with no inputs passes on the caller's inputs", [], 5],
  ['with inputs gives the action only its own', [9], 9],
])('a do %s', (_what, inputs, expected) => {
  const LEAF_ACTION = { id: 'a2', slots: { name: 'leaf' } };
  let leafInput: unknown;
  const world = makeFakeWorld({
    stacks: { 'logic.action': [JUMP_ACTION, LEAF_ACTION] },
    stackRuns: {
      a1: () => {
        runBlock(doBlock, world, { name: 'leaf', inputs });
        return undefined;
      },
      a2: () => {
        leafInput = runBlock(input, world, { number: 1 });
        return undefined;
      },
    },
  });

  runBlock(doBlock, world, { name: 'jump', inputs: [5] });

  expect(leafInput).toBe(expected);
});

test('do ends the action call at stop, without stopping the stack around it', () => {
  const world = makeFakeWorld({
    stacks: { 'logic.action': [JUMP_ACTION] },
    stackRuns: { a1: () => 'break' },
  });

  expect(runBlock(doBlock, world, { name: 'jump', inputs: [] })).toBeUndefined();
});

test('do fails kindly when no action has that name, or two have', () => {
  expect(() => runBlock(doBlock, makeFakeWorld(), { name: 'jump', inputs: [] })).toThrow(
    new FakeFailure('noAction', { name: 'jump' }),
  );
  const world = makeFakeWorld({
    stacks: { 'logic.action': [JUMP_ACTION, { id: 'a2', slots: { name: 'JUMP' } }] },
  });
  expect(() => runBlock(doBlock, world, { name: 'jump', inputs: [] })).toThrow(
    new FakeFailure('twoActions', { name: 'jump' }),
  );
});

test('calc gives back the value the action returns, and fails kindly when it returns none', () => {
  const stacks = { 'logic.action': [JUMP_ACTION] };
  const world = makeFakeWorld({ stacks, stackRuns: { a1: () => ({ return: 42 }) } });
  expect(runBlock(calc, world, { name: 'jump', inputs: [] })).toBe(42);
  expect(() => runBlock(calc, makeFakeWorld({ stacks }), { name: 'jump', inputs: [] })).toThrow(
    new FakeFailure('noReturnValue', { name: 'jump' }),
  );
});

test('return gives the return signal with its value', () => {
  expect(runBlock(returnBlock, makeFakeWorld(), { value: 'yes' })).toEqual({ return: 'yes' });
});

test('input fails kindly outside an action, and when the action was given fewer inputs', () => {
  const world = makeFakeWorld({
    stacks: { 'logic.action': [JUMP_ACTION] },
    stackRuns: {
      a1: () => {
        runBlock(input, world, { number: 2 });
        return undefined;
      },
    },
  });
  expect(() => runBlock(input, world, { number: 1 })).toThrow(new FakeFailure('notInAction'));
  expect(() => runBlock(doBlock, world, { name: 'jump', inputs: [1] })).toThrow(
    new FakeFailure('noInput', { number: 2 }),
  );
});
