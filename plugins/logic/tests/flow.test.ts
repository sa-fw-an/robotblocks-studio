import { expect, test } from 'vitest';
import forever from '../blocks/forever';
import ifBlock from '../blocks/if';
import ifElse from '../blocks/if-else';
import repeat from '../blocks/repeat';
import stop from '../blocks/stop';
import until from '../blocks/until';
import waitUntil from '../blocks/wait-until';
import whileBlock from '../blocks/while';
import { makeFakeWorld, runBlock } from './fake-ctx';

test('repeat runs its mouth 4 times', () => {
  const world = makeFakeWorld();

  runBlock(repeat, world, { times: 4 });

  expect(world.mouthRuns).toEqual(['do', 'do', 'do', 'do']);
});

test('repeat 0 never runs its mouth', () => {
  const world = makeFakeWorld();

  runBlock(repeat, world, { times: 0 });

  expect(world.mouthRuns).toEqual([]);
});

test("signals: 'break' leaves a loop", () => {
  const world = makeFakeWorld({ mouthSignals: [undefined, 'break'] });

  const signal = runBlock(repeat, world, { times: 4 });

  expect(world.mouthRuns).toEqual(['do', 'do']);
  expect(signal).toBeUndefined();
});

test('repeat passes a return signal up to the block around it', () => {
  const world = makeFakeWorld({ mouthSignals: [{ return: 5 }] });

  const signal = runBlock(repeat, world, { times: 4 });

  expect(world.mouthRuns).toEqual(['do']);
  expect(signal).toEqual({ return: 5 });
});

test('forever runs its mouth until stop is used inside', () => {
  const world = makeFakeWorld({ mouthSignals: [undefined, undefined, 'break'] });

  const signal = runBlock(forever, world);

  expect(world.mouthRuns).toEqual(['do', 'do', 'do']);
  expect(signal).toBeUndefined();
});

test('forever waits one frame after each pass that took no run time', () => {
  const world = makeFakeWorld({ mouthSignals: [undefined, undefined, 'break'] });

  runBlock(forever, world);

  expect(world.waits).toEqual([
    { kind: 'until', time: 1 / 60 },
    { kind: 'until', time: 2 / 60 },
  ]);
});

test('while waits one frame after each pass that took no run time', () => {
  const world = makeFakeWorld({ lazyValues: { test: [true, true, false] } });

  runBlock(whileBlock, world);

  expect(world.now).toBe(2 / 60);
});

test('until waits one frame after each pass that took no run time', () => {
  const world = makeFakeWorld({ lazyValues: { test: [false, false, true] } });

  runBlock(until, world);

  expect(world.now).toBe(2 / 60);
});

test('repeat takes no run time when its mouth takes none', () => {
  const world = makeFakeWorld();

  runBlock(repeat, world, { times: 4 });

  expect(world.waits).toEqual([]);
});

test('forever passes a return signal up', () => {
  const world = makeFakeWorld({ mouthSignals: [{ return: 'done' }] });

  expect(runBlock(forever, world)).toEqual({ return: 'done' });
});

test('if runs its mouth when the test is yes', () => {
  const world = makeFakeWorld();

  runBlock(ifBlock, world, { test: true });

  expect(world.mouthRuns).toEqual(['do']);
});

test('if skips its mouth when the test is no', () => {
  const world = makeFakeWorld();

  runBlock(ifBlock, world, { test: false });

  expect(world.mouthRuns).toEqual([]);
});

test('if passes a stop signal up, so stop inside an if leaves the loop around it', () => {
  const world = makeFakeWorld({ mouthSignals: ['break'] });

  expect(runBlock(ifBlock, world, { test: true })).toBe('break');
});

test('if-else runs then when the test is yes', () => {
  const world = makeFakeWorld();

  runBlock(ifElse, world, { test: true });

  expect(world.mouthRuns).toEqual(['then']);
});

test('if-else runs else when the test is no', () => {
  const world = makeFakeWorld();

  runBlock(ifElse, world, { test: false });

  expect(world.mouthRuns).toEqual(['else']);
});

test('while asks its test before each loop and stops when it is no', () => {
  const world = makeFakeWorld({ lazyValues: { test: [true, true, false] } });

  runBlock(whileBlock, world);

  expect(world.mouthRuns).toEqual(['do', 'do']);
});

test('while stops at a stop signal', () => {
  const world = makeFakeWorld({ lazyValues: { test: [true, true] }, mouthSignals: ['break'] });

  runBlock(whileBlock, world);

  expect(world.mouthRuns).toEqual(['do']);
});

test('until runs its mouth until the test is yes', () => {
  const world = makeFakeWorld({ lazyValues: { test: [false, false, true] } });

  runBlock(until, world);

  expect(world.mouthRuns).toEqual(['do', 'do']);
});

test('until passes a return signal up', () => {
  const world = makeFakeWorld({ lazyValues: { test: [false] }, mouthSignals: [{ return: 1 }] });

  expect(runBlock(until, world)).toEqual({ return: 1 });
});

test('wait-until checks again every 1/60 s until the test is yes', () => {
  const world = makeFakeWorld({ lazyValues: { test: [false, false, true] } });

  runBlock(waitUntil, world);

  expect(world.waits).toEqual([
    { kind: 'until', time: 1 / 60 },
    { kind: 'until', time: 2 / 60 },
  ]);
});

test('stop gives the break signal', () => {
  expect(runBlock(stop, makeFakeWorld())).toBe('break');
});
