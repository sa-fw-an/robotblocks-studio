import type { Gain } from 'tone';
import { beforeEach, expect, test, vi } from 'vitest';
import { makeSoundScope } from '../tone-scope';

const happened: string[] = [];

// A stand-in analyser for each thread: its latest samples are all the thread's id divided by 10.
function makeFakeAnalyser(thread: number) {
  return {
    fftSize: 0,
    getFloatTimeDomainData: (wave: Float32Array) => wave.fill(thread / 10),
    disconnect: () => happened.push(`disconnect ${String(thread)}`),
  };
}

let nextAnalyser = 0;
vi.mock('tone', () => ({
  getContext: () => ({
    rawContext: {
      createAnalyser: () => {
        happened.push('createAnalyser');
        nextAnalyser += 1;
        return makeFakeAnalyser(nextAnalyser);
      },
    },
  }),
}));

// A stand-in for one thread's gain: it notes what it is connected to.
function makeThreadOutput(thread: number): Gain {
  const connect = () => happened.push(`connect thread ${String(thread)}`);
  // The scope only calls connect on a thread's gain.
  return { connect } as unknown as Gain;
}

beforeEach(() => {
  happened.length = 0;
  nextAnalyser = 0;
});

test('the scope makes no analyser until a tool reads it', () => {
  makeSoundScope(new Map([[1, makeThreadOutput(1)]]));

  expect(happened).toEqual([]);
});

test('reading gives one wave for each thread that has sounded, each from its own analyser', () => {
  const threadOutputs = new Map([
    [1, makeThreadOutput(1)],
    [2, makeThreadOutput(2)],
  ]);
  const scope = makeSoundScope(threadOutputs);

  const waves = scope.readWaves();
  scope.readWaves();

  expect(happened).toEqual([
    'createAnalyser',
    'connect thread 1',
    'createAnalyser',
    'connect thread 2',
  ]);
  expect(waves.map(({ thread }) => thread)).toEqual([1, 2]);
  expect(waves[0]?.wave).toHaveLength(2048);
  expect(waves[1]?.wave[0]).toBeCloseTo(0.2);
});

test('a thread that sounds later gets its wave from then on', () => {
  const threadOutputs = new Map([[1, makeThreadOutput(1)]]);
  const scope = makeSoundScope(threadOutputs);
  scope.readWaves();

  threadOutputs.set(3, makeThreadOutput(3));

  expect(scope.readWaves().map(({ thread }) => thread)).toEqual([1, 3]);
});

test('a thread whose gain was let go has no wave, and a new gain with its id gets a new analyser', () => {
  const threadOutputs = new Map([[1, makeThreadOutput(1)]]);
  const scope = makeSoundScope(threadOutputs);
  scope.readWaves();

  threadOutputs.delete(1);
  expect(scope.readWaves()).toEqual([]);
  expect(happened.at(-1)).toBe('disconnect 1');

  threadOutputs.set(1, makeThreadOutput(1));
  scope.readWaves();
  expect(happened.slice(-2)).toEqual(['createAnalyser', 'connect thread 1']);
});

test('switching the sound plugin off lets go of every analyser', () => {
  const scope = makeSoundScope(new Map([[1, makeThreadOutput(1)]]));
  scope.readWaves();

  scope.dispose();

  expect(happened.at(-1)).toBe('disconnect 1');
});
