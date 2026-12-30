import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { FakeFailure } from '../../../base/kernel/tests/run-block';
import caseBlock from '../blocks/case';
import defaultBlock from '../blocks/default';
import switchBlock from '../blocks/switch';
import memory from '../memory';
import { makeFakeWorld, runBlock } from './fake-ctx';
import type { FakeWorld } from './fake-ctx';

function insideSwitch(world: FakeWorld, value: number | string) {
  world.ctx.memory(memory).switches.push({ value, isMatched: false });
}

test('switch runs its mouth once and passes its signal up', () => {
  const world = makeFakeWorld({ mouthSignals: ['break'] });

  const signal = runBlock(switchBlock, world, { value: 2 });

  expect(world.mouthRuns).toEqual(['do']);
  expect(signal).toBe('break');
});

test('switch forgets its value when its mouth is done', () => {
  const world = makeFakeWorld();

  runBlock(switchBlock, world, { value: 2 });

  expect(world.ctx.memory(memory).switches).toEqual([]);
});

test("case runs its mouth when its value is the same as the switch's value", () => {
  const world = makeFakeWorld();
  insideSwitch(world, 2);

  runBlock(caseBlock, world, { value: 2 });

  expect(world.mouthRuns).toEqual(['do']);
});

test("case skips its mouth when its value is not the switch's value", () => {
  const world = makeFakeWorld();
  insideSwitch(world, 2);

  runBlock(caseBlock, world, { value: 3 });

  expect(world.mouthRuns).toEqual([]);
});

test('case matches numbers by size, so 1/2 matches 0.5', () => {
  const world = makeFakeWorld();
  insideSwitch(world, 0.5);

  runBlock(caseBlock, world, { value: makeFraction(1, 2) });

  expect(world.mouthRuns).toEqual(['do']);
});

test('case matches text that reads the same, so "2" matches 2', () => {
  const world = makeFakeWorld();
  insideSwitch(world, 2);

  runBlock(caseBlock, world, { value: '2' });

  expect(world.mouthRuns).toEqual(['do']);
});

test('only the first matching case runs', () => {
  const world = makeFakeWorld();
  insideSwitch(world, 2);

  runBlock(caseBlock, world, { value: 2 });
  runBlock(caseBlock, world, { value: 2 });

  expect(world.mouthRuns).toEqual(['do']);
});

test('case passes the signal from its mouth up to the switch', () => {
  const world = makeFakeWorld({ mouthSignals: [{ return: 5 }] });
  insideSwitch(world, 2);

  const signal = runBlock(caseBlock, world, { value: 2 });

  expect(signal).toEqual({ return: 5 });
});

test('default runs its mouth when no case matched', () => {
  const world = makeFakeWorld();
  insideSwitch(world, 2);

  runBlock(caseBlock, world, { value: 3 });
  runBlock(defaultBlock, world);

  expect(world.mouthRuns).toEqual(['do']);
});

test('default skips its mouth when a case already matched', () => {
  const world = makeFakeWorld();
  insideSwitch(world, 2);

  runBlock(caseBlock, world, { value: 2 });
  runBlock(defaultBlock, world);

  expect(world.mouthRuns).toEqual(['do']);
});

test('case outside a switch stops the thread with a kind message', () => {
  expect(() => runBlock(caseBlock, makeFakeWorld(), { value: 1 })).toThrow(
    new FakeFailure('notInSwitch', undefined),
  );
});

test('default outside a switch stops the thread with a kind message', () => {
  expect(() => runBlock(defaultBlock, makeFakeWorld())).toThrow(
    new FakeFailure('notInSwitch', undefined),
  );
});

test('case and default say they belong inside switch', () => {
  expect(caseBlock.belongsInside).toEqual(['logic.switch']);
  expect(defaultBlock.belongsInside).toEqual(['logic.switch']);
});

test('case matches a typed fraction with the same number', () => {
  const world = makeFakeWorld();
  insideSwitch(world, 0.25);

  runBlock(caseBlock, world, { value: '1/4' });

  expect(world.mouthRuns).toEqual(['do']);
});
