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

test('switch runs its mouth once, passes its signal up and forgets its value', () => {
  const world = makeFakeWorld({ mouthSignals: ['break'] });
  const signal = runBlock(switchBlock, world, { value: 2 });
  expect(world.mouthRuns).toEqual(['do']);
  expect(signal).toBe('break');
  expect(world.ctx.memory(memory).switches).toEqual([]);
});

test.each([
  ['2', 2, 2, ['do']],
  ['3', 2, 3, []],
  ['the fraction 1/2', 0.5, makeFraction(1, 2), ['do']],
  ['the text "2"', 2, '2', ['do']],
  ['the text "1/4"', 0.25, '1/4', ['do']],
])(
  'case %s in a switch on %d runs its mouth only when they are equal',
  (_name, switched, value, runs) => {
    const world = makeFakeWorld();
    insideSwitch(world, switched);
    runBlock(caseBlock, world, { value });
    expect(world.mouthRuns).toEqual(runs);
  },
);

test('only the first matching case runs, and default does not after it', () => {
  const world = makeFakeWorld();
  insideSwitch(world, 2);
  runBlock(caseBlock, world, { value: 2 });
  runBlock(caseBlock, world, { value: 2 });
  runBlock(defaultBlock, world);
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

test('case and default outside a switch stop the thread with a kind message', () => {
  const fails = new FakeFailure('notInSwitch');
  expect(() => runBlock(caseBlock, makeFakeWorld(), { value: 1 })).toThrow(fails);
  expect(() => runBlock(defaultBlock, makeFakeWorld())).toThrow(fails);
});

test('case and default say they belong inside switch', () => {
  expect(caseBlock.belongsInside).toEqual(['logic.switch']);
  expect(defaultBlock.belongsInside).toEqual(['logic.switch']);
});
