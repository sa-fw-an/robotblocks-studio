import { afterEach, expect, test, vi } from 'vitest';
import { makeWorkKeeper } from '../src/tools/work-keeper';
import { keepUserSettings } from '../src/window/user-settings';
import { makeFakeStorage } from './window-fakes';

const PLACE = { project: 'p1', from: 'b1' };

afterEach(() => {
  vi.useRealTimers();
});

function startKeeper() {
  vi.useFakeTimers();
  const { storage, written } = makeFakeStorage();
  const keeper = makeWorkKeeper(keepUserSettings(storage, {}), 'sea.net');
  return { keeper, written };
}

test('many saves in a moment are written once, with the newest work', () => {
  const { keeper, written } = startKeeper();

  for (let cell = 1; cell <= 5; cell++) keeper.save(PLACE, cell);
  vi.advanceTimersByTime(1000);

  expect(written).toEqual([['app.toolWork.sea.net', [{ ...PLACE, work: 5 }]]]);
});

test('waiting work reads back before it is written, and write writes it at once', () => {
  const { keeper, written } = startKeeper();

  keeper.save(PLACE, 'grid');
  expect(keeper.read(PLACE)).toBe('grid');
  keeper.write();

  expect(written).toHaveLength(1);
  expect(keeper.read(PLACE)).toBe('grid');
});

test('work for another tool block writes the waiting work first', () => {
  const { keeper } = startKeeper();

  keeper.save(PLACE, 'first');
  keeper.save({ project: 'p1', from: 'b2' }, 'second');
  keeper.write();

  expect(keeper.read(PLACE)).toBe('first');
});
