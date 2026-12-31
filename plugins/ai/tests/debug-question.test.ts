import { expect, test } from 'vitest';
import { failureText } from '../debug-question';
import { MELODY } from './test-project';

test('a failure gives the block, the error and its details, and no failure gives no words', () => {
  const failure = { block: 'n2', code: 'emptySlot', params: { slot: 'value' } };

  expect(failureText(MELODY, failure)).toBe('music.note failed with emptySlot {"slot":"value"}');
  expect(failureText(MELODY, undefined)).toBe('');
});
