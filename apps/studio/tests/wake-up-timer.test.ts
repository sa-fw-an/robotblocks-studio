import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { makeWorkerTimer } from '../src/wake-up-timer';

const TICK_MILLISECONDS = 25;

class FakeWorker {
  static made: FakeWorker[] = [];
  onmessage: (() => void) | null = null;
  onerror: (() => void) | null = null;
  terminate = vi.fn();

  constructor() {
    FakeWorker.made.push(this);
  }
}

beforeEach(() => {
  vi.useFakeTimers();
  FakeWorker.made = [];
  vi.stubGlobal('Worker', FakeWorker);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test('the worker wakes the engine, with no page timer beside it', () => {
  const onTick = vi.fn();
  makeWorkerTimer().start(onTick);

  FakeWorker.made[0]?.onmessage?.();
  vi.advanceTimersByTime(4 * TICK_MILLISECONDS);

  expect(onTick).toHaveBeenCalledTimes(1);
});

test('where no worker can be made, a page timer wakes the engine until it is stopped', () => {
  vi.stubGlobal('Worker', function refuse() {
    throw new DOMException('Workers are not allowed here', 'SecurityError');
  });
  const onTick = vi.fn();
  const timer = makeWorkerTimer();

  timer.start(onTick);
  vi.advanceTimersByTime(4 * TICK_MILLISECONDS);
  timer.stop();
  vi.advanceTimersByTime(4 * TICK_MILLISECONDS);

  expect(onTick).toHaveBeenCalledTimes(4);
});

test('when the worker file does not load, one page timer takes over, also after starting again', () => {
  const onTick = vi.fn();
  const timer = makeWorkerTimer();

  timer.start(onTick);
  FakeWorker.made[0]?.onerror?.();
  timer.start(onTick);
  FakeWorker.made[1]?.onerror?.();
  vi.advanceTimersByTime(4 * TICK_MILLISECONDS);

  expect(onTick).toHaveBeenCalledTimes(4);
  expect(FakeWorker.made.map((worker) => worker.terminate.mock.calls.length)).toEqual([1, 1]);
});

test('a worker that fails only after Stop, or after a newer start, starts no page timer', () => {
  const onTick = vi.fn();
  const timer = makeWorkerTimer();

  timer.start(onTick);
  timer.start(onTick);
  FakeWorker.made[0]?.onerror?.();
  timer.stop();
  FakeWorker.made[1]?.onerror?.();
  vi.advanceTimersByTime(4 * TICK_MILLISECONDS);

  expect(onTick).not.toHaveBeenCalled();
});
