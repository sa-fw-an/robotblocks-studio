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
