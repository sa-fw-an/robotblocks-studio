import { expect, test } from 'vitest';
import { debugBody } from '../debug-question';
import { MELODY } from './test-project';

test('a failure gives the error and marks its block in the outline', () => {
  const failure = { block: 'n2', code: 'emptySlot', params: { slot: 'value' } };

  const body = debugBody(MELODY, failure, '');

  expect(body.error).toBe('music.note failed with emptySlot {"slot":"value"}');
  expect(body.outline).toContain('music.note  <- red: emptySlot');
});

test('with no failure the error is empty', () => {
  expect(debugBody(MELODY, undefined, 'Hi?').error).toBe('');
});
