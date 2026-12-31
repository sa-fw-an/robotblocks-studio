import { makeFraction } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { FakeFailure } from '../../../base/kernel/tests/run-block';
import changeBy from '../blocks/change-by';
import get from '../blocks/get';
import set from '../blocks/set';
import memory from '../memory';
import { makeFakeWorld, runBlock } from './fake-ctx';
import type { FakeWorld } from './fake-ctx';

function withVariables(variables: PlainValue[]) {
  return { pluginData: { logic: { variables } } };
}

// A second thread in the same run: its own thread memory, the same shared memory.
function makeOtherThread(world: FakeWorld, pluginData: Record<string, PlainValue> = {}) {
  const other = makeFakeWorld({ pluginData });
  other.sharedMemories = world.sharedMemories;
  return other;
}

test('logic: global variables are shared by every thread', () => {
  const world = makeFakeWorld();
  const other = makeOtherThread(world);

  runBlock(set, world, { name: 'score', value: 5 });

  expect(runBlock(get, other, { name: 'score' })).toBe(5);
});

test('logic: "just for this thread" variables keep one value per thread', () => {
  const setup = withVariables([{ name: 'step', startingValue: 0, justForThisThread: true }]);
  const world = makeFakeWorld(setup);
  const other = makeOtherThread(world, setup.pluginData);

  runBlock(set, world, { name: 'step', value: 3 });

  expect(runBlock(get, world, { name: 'step' })).toBe(3);
  expect(runBlock(get, other, { name: 'step' })).toBe(0);
});

test('a variable read before anything set it gives its starting value, or 0 when the list has none', () => {
  const world = makeFakeWorld(
    withVariables([{ name: 'lives', startingValue: 3 }, { name: 'gold' }]),
  );
  expect(runBlock(get, world, { name: 'lives' })).toBe(3);
  expect(runBlock(get, world, { name: 'gold' })).toBe(0);
});

test.each(['score', 'constructor'])(
  'get fails kindly for %s, which is not in the list and was never set',
  (name) => {
    expect(() => runBlock(get, makeFakeWorld(), { name })).toThrow(
      new FakeFailure('noVariable', { name }),
    );
  },
);

test('set fails kindly for the name JavaScript keeps for itself', () => {
  expect(() => runBlock(set, makeFakeWorld(), { name: '__proto__', value: 5 })).toThrow(
    new FakeFailure('reservedName', { name: '__proto__' }),
  );
});

test('variable names match whatever their case and spaces', () => {
  const world = makeFakeWorld();
  runBlock(set, world, { name: 'My  Box ', value: 5 });
  expect(runBlock(get, world, { name: 'my\u00a0box' })).toBe(5);
});

test('a broken entry in the variable list is left out', () => {
  const world = makeFakeWorld(withVariables([{ name: 7 }, 'lives', null]));

  expect(() => runBlock(get, world, { name: 'lives' })).toThrow(FakeFailure);
});

test('change-by adds to a variable and keeps fractions exact, also when its text is a number', () => {
  const world = makeFakeWorld();
  runBlock(set, world, { name: 'length', value: makeFraction(1, 3) });

  runBlock(changeBy, world, { name: 'length', by: makeFraction(1, 3) });

  expect(runBlock(get, world, { name: 'length' })).toEqual(makeFraction(2, 3));
  runBlock(set, world, { name: 'count', value: '2' });
  runBlock(changeBy, world, { name: 'count', by: makeFraction(1, 1) });
  expect(runBlock(get, world, { name: 'count' })).toEqual(makeFraction(3, 1));
});

test('change-by fails kindly when the variable does not hold a number', () => {
  const world = makeFakeWorld();
  runBlock(set, world, { name: 'pet', value: 'cat' });

  expect(() => runBlock(changeBy, world, { name: 'pet', by: makeFraction(1, 1) })).toThrow(
    new FakeFailure('variableNotNumber', { name: 'pet' }),
  );
});

test("the Status tool sees each variable by its name key, a thread's own ones beside the global ones", () => {
  const setup = withVariables([{ name: 'step', startingValue: 0, justForThisThread: true }]);
  const world = makeFakeWorld(setup);
  runBlock(set, world, { name: 'Score', value: 5 });
  runBlock(set, world, { name: 'step', value: 3 });

  const fields = memory.statusFields?.(world.ctx.memory(memory), world.ctx.sharedMemory(memory));

  expect(fields).toEqual({ score: 5, step: 3 });
});
