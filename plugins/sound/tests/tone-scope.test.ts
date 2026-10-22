import { beforeEach, expect, test, vi } from 'vitest';
import { makeSoundScope } from '../tone-scope';

const happened: string[] = [];

// A stand-in analyser: its latest samples are all 0.5.
const fakeAnalyser = {
  fftSize: 0,
  getFloatTimeDomainData: (wave: Float32Array) => wave.fill(0.5),
  disconnect: () => happened.push('disconnect'),
};

vi.mock('tone', () => ({
  getContext: () => ({
    rawContext: {
      createAnalyser: () => {
        happened.push('createAnalyser');
        return fakeAnalyser;
      },
    },
  }),
  getDestination: () => ({ connect: () => happened.push('connect to the speakers') }),
}));

beforeEach(() => {
  happened.length = 0;
});

test('the scope makes no analyser until a tool reads it', () => {
  makeSoundScope();

  expect(happened).toEqual([]);
});

test('reading gives the latest samples of the sound going to the speakers, from one analyser', () => {
  const scope = makeSoundScope();

  const wave = scope.readWave();
  scope.readWave();

  expect(happened).toEqual(['createAnalyser', 'connect to the speakers']);
  expect(wave).toHaveLength(2048);
  expect(wave[0]).toBe(0.5);
});

test('switching the sound plugin off lets go of the analyser', () => {
  const scope = makeSoundScope();
  scope.readWave();

  scope.dispose();

  expect(happened.at(-1)).toBe('disconnect');
});
