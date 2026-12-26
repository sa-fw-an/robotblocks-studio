import { Gain } from 'tone';
import { expect, test, vi } from 'vitest';
import { gainFor, letGoOfEnded, makeThreadGains, moveMixes } from '../thread-gains';

const moves = vi.hoisted(() => [] as unknown[]);

vi.mock('tone', () => ({
  Gain: class {
    gain = {
      setValueAtTime: (mix: number, at: number) => moves.push({ set: mix, at }),
      rampTo: (mix: number, seconds: number, at: number) => moves.push({ slide: mix, seconds, at }),
    };
    constructor(mix: number) {
      moves.push({ made: mix });
    }
    connect() {
      return this;
    }
    dispose() {
      return this;
    }
  },
}));

function gainsWithThread1(mix: number) {
  const threads = makeThreadGains(new Gain(1));
  gainFor(threads, 1, mix, 0);
  moves.length = 0;
  return threads;
}

test('a thread that sounds first at half volume gets a gain of a half', () => {
  const threads = makeThreadGains(new Gain(1));
  moves.length = 0;

  gainFor(threads, 1, 0.5, 2);

  expect(moves).toEqual([{ made: 0.5 }]);
});

test('a next note at the same mix moves nothing, and one at another mix moves the gain as it starts', () => {
  const threads = gainsWithThread1(1);

  gainFor(threads, 1, 1, 2);
  expect(moves).toEqual([]);

  gainFor(threads, 1, 0.25, 3);
  expect(moves).toEqual([{ set: 0.25, at: 3 }]);
});

test('a moved slider slides the gain from now, and only when its mix is another one', () => {
  const threads = gainsWithThread1(1);

  moveMixes(threads, () => 0.4, 5);
  moveMixes(threads, () => 0.4, 6);

  expect(moves).toEqual([{ slide: 0.4, seconds: 0.03, at: 5 }]);
});

test('an ended thread is let go, and the next one with its number starts at its own mix', () => {
  const threads = gainsWithThread1(0.2);

  letGoOfEnded(threads, () => false);
  gainFor(threads, 1, 1, 9);

  expect(moves).toEqual([{ made: 1 }]);
});
