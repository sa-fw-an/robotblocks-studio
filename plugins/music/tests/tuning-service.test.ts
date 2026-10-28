import type { Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { makeTuningService } from '../tuning-service';
import { makeFakeApi } from './fake-api';

const SAVED = '1/1 9/8 5/4';

function tuningWith(saved: string | undefined) {
  const { api } = makeFakeApi(
    saved === undefined ? {} : { settings: { 'custom-temperament': saved } },
  );
  const settings = saved === undefined ? {} : { music: { 'custom-temperament': saved } };
  // The service reads only the project's settings.
  api.program = { ...api.program, read: () => ({ settings }) as Project };
  return makeTuningService(api);
}

test('the custom ratios are the saved list, word by word', () => {
  expect(tuningWith(SAVED).customRatios()).toEqual(['1/1', '9/8', '5/4']);
});

test('a saved list that breaks the rules gives the default list to start again from', () => {
  expect(tuningWith('1/1 3/2 5/4').customRatios()).toHaveLength(12);
});

test('changing the custom ratios is one setSetting change from the saved list to the new one', () => {
  expect(tuningWith(SAVED).customRatiosChange(['1/1', '9/8', '4/3'])).toEqual({
    kind: 'setSetting',
    plugin: 'music',
    setting: 'custom-temperament',
    before: SAVED,
    after: '1/1 9/8 4/3',
  });
});

test('a change from the default has nothing saved before it', () => {
  expect(tuningWith(undefined).customRatiosChange(['1/1', '1.5'])).toMatchObject({
    before: undefined,
    after: '1/1 1.5',
  });
});

test('ratios out of order, or not starting at 1/1, make no change', () => {
  const tuning = tuningWith(SAVED);

  expect(tuning.customRatiosChange(['1/1', '5/4', '9/8'])).toBeUndefined();
  expect(tuning.customRatiosChange(['9/8', '5/4'])).toBeUndefined();
  expect(tuning.customRatiosChange(['1/1', '2/1'])).toBeUndefined();
});

test('ratiosOf gives the meantones and the custom list', () => {
  const tuning = tuningWith(SAVED);

  expect(tuning.ratiosOf('meantone-third')).toHaveLength(19);
  expect(tuning.ratiosOf('custom')).toEqual([1, 9 / 8, 5 / 4]);
  expect(tuning.ratiosOf('nope')).toBeUndefined();
});
