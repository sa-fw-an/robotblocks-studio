import type { Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { makeTuningService } from '../tuning-service';
import { makeFakeApi } from './fake-api';

const SAVED = '1/1 9/8 5/4';
const DEFAULT_OCTAVE = '2/1';

function tuningWith(saved: Record<string, string>) {
  const { api } = makeFakeApi({ settings: saved });
  // The service reads only the project's settings.
  const settings: Project['settings'] = { music: saved };
  api.program = { ...api.program, read: () => ({ settings, pluginData: {} }) as Project };
  return makeTuningService(api);
}

test('the custom temperament is the saved list, word by word, and the octave, 2/1 when none is saved', () => {
  expect(tuningWith({ 'custom-temperament': SAVED }).customTemperament('custom')).toEqual({
    ratios: ['1/1', '9/8', '5/4'],
    octave: DEFAULT_OCTAVE,
  });
});

test('a saved custom octave like 3/1 is read with its ratios', () => {
  const saved = { 'custom-temperament': '1/1 5/2', 'custom-octave': '3/1' };

  expect(tuningWith(saved).customTemperament('custom')).toEqual({
    ratios: ['1/1', '5/2'],
    octave: '3/1',
  });
});

test('a saved list that breaks the rules gives the default list and octave to start again from', () => {
  const custom = tuningWith({ 'custom-temperament': '1/1 3/2 5/4' }).customTemperament('custom');

  expect(custom.ratios).toHaveLength(12);
  expect(custom.octave).toBe(DEFAULT_OCTAVE);
});

test('changing the custom ratios is one setSetting change from the saved list to the new one', () => {
  const tuning = tuningWith({ 'custom-temperament': SAVED });

  expect(
    tuning.customTemperamentChanges('custom', {
      ratios: ['1/1', '9/8', '4/3'],
      octave: DEFAULT_OCTAVE,
    }),
  ).toEqual([
    {
      kind: 'setSetting',
      plugin: 'music',
      setting: 'custom-temperament',
      before: SAVED,
      after: '1/1 9/8 4/3',
    },
  ]);
});

test('a change from the default has nothing saved before it', () => {
  const changes = tuningWith({}).customTemperamentChanges('custom', {
    ratios: ['1/1', '1.5'],
    octave: DEFAULT_OCTAVE,
  });

  expect(changes?.[0]).toMatchObject({ before: undefined, after: '1/1 1.5' });
});

test('a new octave is a second setSetting change in the same list', () => {
  const tuning = tuningWith({ 'custom-temperament': SAVED });

  const changes = tuning.customTemperamentChanges('custom', {
    ratios: ['1/1', '5/2'],
    octave: '3/1',
  });

  expect(changes?.[1]).toEqual({
    kind: 'setSetting',
    plugin: 'music',
    setting: 'custom-octave',
    before: undefined,
    after: '3/1',
  });
});

test('ratios out of order, not starting at 1/1, or not below the octave, make no change', () => {
  const tuning = tuningWith({ 'custom-temperament': SAVED });
  const changesFor = (ratios: string[], octave = DEFAULT_OCTAVE) =>
    tuning.customTemperamentChanges('custom', { ratios, octave });

  expect(changesFor(['1/1', '5/4', '9/8'])).toBeUndefined();
  expect(changesFor(['9/8', '5/4'])).toBeUndefined();
  expect(changesFor(['1/1', '2/1'])).toBeUndefined();
  expect(changesFor(['1/1', '5/2'], '2/1')).toBeUndefined();
  expect(changesFor(['1/1'], '1/2')).toBeUndefined();
});

test('ratiosOf gives the meantones and the custom list', () => {
  const tuning = tuningWith({ 'custom-temperament': SAVED });

  expect(tuning.ratiosOf('meantone-third')).toHaveLength(19);
  expect(tuning.ratiosOf('custom')).toEqual([1, 9 / 8, 5 / 4]);
  expect(tuning.ratiosOf('nope')).toBeUndefined();
});

test('the base pitch plays at the hertz music gives it in each temperament and A4', () => {
  const c4 = { name: 'C', octave: 4 };
  const tuning = tuningWith({});

  expect(tuning.baseHertz('just', c4)).toBeCloseTo(264, 10);
  expect(tuning.baseHertz('equal-19', c4)).toBeCloseTo(440 * 2 ** (-14 / 19), 10);
  expect(tuning.baseHertz('equal', { name: 'A', octave: 4 })).toBe(440);
});

test("the base pitch follows the project's A4 setting", () => {
  const { api } = makeFakeApi({ settings: { a4: 432 } });

  expect(makeTuningService(api).baseHertz('equal', { name: 'A', octave: 4 })).toBe(432);
});
