import { afterEach, expect, test, vi } from 'vitest';
import { countUnsentAnswers } from '../unsent-answers.ts';
import { makeResponseFor } from './fake-response.ts';

afterEach(() => {
  vi.useRealTimers();
});

test('big answers a caller has not read yet count against them, and against everyone, until they are taken', () => {
  const unsent = countUnsentAnswers({ perCaller: 100, total: 150 });
  const first = makeResponseFor('10.0.0.1');
  unsent.hold(first, 100);
  const isFullFor = (address: string) => unsent.isFullFor(makeResponseFor(address));

  expect([isFullFor('10.0.0.1'), isFullFor('10.0.0.2')]).toEqual([true, false]);
  unsent.hold(makeResponseFor('10.0.0.2'), 50);
  expect(isFullFor('10.0.0.3')).toBe(true);
  first.emit('close');
  expect(isFullFor('10.0.0.1')).toBe(false);
});

test('a reader that takes a few bytes at a time is cut off after two minutes', () => {
  vi.useFakeTimers();
  const response = makeResponseFor('10.0.0.1');
  countUnsentAnswers({ perCaller: 100, total: 100 }).hold(response, 50);

  vi.advanceTimersByTime(119_000);
  expect(response.destroyed).toBe(false);
  vi.advanceTimersByTime(1_000);

  expect(response.destroyed).toBe(true);
});

test('an answer to a caller who has hung up already does not count', () => {
  const unsent = countUnsentAnswers({ perCaller: 100, total: 100 });
  const gone = makeResponseFor('10.0.0.1');
  gone.destroy();

  unsent.hold(gone, 100);

  expect(unsent.isFullFor(makeResponseFor('10.0.0.1'))).toBe(false);
});
