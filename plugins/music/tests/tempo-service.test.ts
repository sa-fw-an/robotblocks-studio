import { expect, test } from 'vitest';
import { makeTempoService } from '../tempo-service';
import { makeFakeApi } from './fake-api';

test('the project tempo is the tempo setting', () => {
  const { api } = makeFakeApi({ settings: { tempo: 120 } });

  expect(makeTempoService(api).projectTempo()).toBe(120);
});

test('a project that never set its tempo plays tools at 90', () => {
  const { api } = makeFakeApi();

  expect(makeTempoService(api).projectTempo()).toBe(90);
});

test('quarter notes last their seconds at the project tempo', () => {
  const { api } = makeFakeApi({ settings: { tempo: 120 } });

  expect(makeTempoService(api).secondsOf(3)).toBe(1.5);
});

test('a tempo is 30 to 1000 quarter notes a minute', () => {
  const { isTempo } = makeTempoService(makeFakeApi().api);

  expect([29, 30, 1000, 1001].map(isTempo)).toEqual([false, true, true, false]);
});
