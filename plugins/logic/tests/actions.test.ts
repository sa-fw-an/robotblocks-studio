import { expect, test } from 'vitest';
import { FakeFailure } from '../../../base/kernel/tests/run-block';
import action from '../blocks/action';
import calc from '../blocks/calc';
import doBlock from '../blocks/do';
import input from '../blocks/input';
import returnBlock from '../blocks/return';
import start from '../blocks/start';
import { makeFakeWorld, runBlock } from './fake-ctx';

const JUMP_ACTION = { id: 'a1', slots: { name: 'jump' } };

test('start starts its stack when Play is pressed', () => {
  expect(start.shape === 'start' && start.trigger).toBe('play');
});

test('action only starts when another block calls it', () => {
  expect(action.shape === 'start' && action.trigger).toBe('call');
});

test('do runs the action with that name inside this thread', () => {
  const world = makeFakeWorld({ stacks: { 'logic.action': [JUMP_ACTION] } });

  runBlock(doBlock, world, { name: 'jump', inputs: [] });

  expect(world.stackRuns).toEqual(['a1']);
});

test('do finds the action whatever its case and outer spaces', () => {
  const world = makeFakeWorld({ stacks: { 'logic.action': [JUMP_ACTION] } });

  runBlock(doBlock, world, { name: ' Jump ', inputs: [] });

  expect(world.stackRuns).toEqual(['a1']);
});

test('logic: actions take inputs, and input 1 reads the first one', () => {
  let firstInput: unknown;
  const world = makeFakeWorld({
    stacks: { 'logic.action': [JUMP_ACTION] },
    stackRuns: {
      a1: () => {
        firstInput = runBlock(input, world, { number: 1 });
        return undefined;
      },
    },
  });

  runBlock(doBlock, world, { name: 'jump', inputs: [7, 'high'] });

  expect(firstInput).toBe(7);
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

test("a do with no inputs passes on the caller's inputs", () => {
  const LEAF_ACTION = { id: 'a2', slots: { name: 'leaf' } };
  let leafInput: unknown;
  const world = makeFakeWorld({
    stacks: { 'logic.action': [JUMP_ACTION, LEAF_ACTION] },
    stackRuns: {
      a1: () => {
        runBlock(doBlock, world, { name: 'leaf', inputs: [] });
        return undefined;
      },
      a2: () => {
        leafInput = runBlock(input, world, { number: 1 });
        return undefined;
      },
    },
  });

  runBlock(doBlock, world, { name: 'jump', inputs: [5] });

  expect(leafInput).toBe(5);
});

test('a do with inputs gives the action only its own inputs', () => {
  const LEAF_ACTION = { id: 'a2', slots: { name: 'leaf' } };
  let leafInput: unknown;
  const world = makeFakeWorld({
    stacks: { 'logic.action': [JUMP_ACTION, LEAF_ACTION] },
    stackRuns: {
      a1: () => {
        runBlock(doBlock, world, { name: 'leaf', inputs: [9] });
        return undefined;
      },
      a2: () => {
        leafInput = runBlock(input, world, { number: 1 });
        return undefined;
      },
    },
  });

  runBlock(doBlock, world, { name: 'jump', inputs: [5] });

  expect(leafInput).toBe(9);
});

test('do ends the action call at stop, without stopping the stack around it', () => {
  const world = makeFakeWorld({
    stacks: { 'logic.action': [JUMP_ACTION] },
    stackRuns: { a1: () => 'break' },
  });

  expect(runBlock(doBlock, world, { name: 'jump', inputs: [] })).toBeUndefined();
});

test('do fails kindly when there is no action with that name', () => {
  const world = makeFakeWorld();

  expect(() => runBlock(doBlock, world, { name: 'jump', inputs: [] })).toThrow(
    new FakeFailure('noAction', { name: 'jump' }),
  );
});

test('do fails kindly when two actions have that name', () => {
  const world = makeFakeWorld({
    stacks: { 'logic.action': [JUMP_ACTION, { id: 'a2', slots: { name: 'JUMP' } }] },
  });

  expect(() => runBlock(doBlock, world, { name: 'jump', inputs: [] })).toThrow(
    new FakeFailure('twoActions', { name: 'jump' }),
  );
});

test('logic: actions give back values with return and calc', () => {
  const world = makeFakeWorld({
    stacks: { 'logic.action': [JUMP_ACTION] },
    stackRuns: { a1: () => ({ return: 42 }) },
  });

  expect(runBlock(calc, world, { name: 'jump', inputs: [] })).toBe(42);
});

test('calc fails kindly when the action gives back no value', () => {
  const world = makeFakeWorld({ stacks: { 'logic.action': [JUMP_ACTION] } });

  expect(() => runBlock(calc, world, { name: 'jump', inputs: [] })).toThrow(
    new FakeFailure('noReturnValue', { name: 'jump' }),
  );
});

test('return gives the return signal with its value', () => {
  expect(runBlock(returnBlock, makeFakeWorld(), { value: 'yes' })).toEqual({ return: 'yes' });
});

test('input fails kindly outside an action', () => {
  expect(() => runBlock(input, makeFakeWorld(), { number: 1 })).toThrow(
    new FakeFailure('notInAction', undefined),
  );
});

test('input fails kindly when the action was given fewer inputs', () => {
  const world = makeFakeWorld({
    stacks: { 'logic.action': [JUMP_ACTION] },
    stackRuns: {
      a1: () => {
        runBlock(input, world, { number: 2 });
        return undefined;
      },
    },
  });

  expect(() => runBlock(doBlock, world, { name: 'jump', inputs: [1] })).toThrow(
    new FakeFailure('noInput', { number: 2 }),
  );
});
