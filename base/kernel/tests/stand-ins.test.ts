import { expect, test } from 'vitest';
import { makeApiStandIns } from '../src/index';

test('the api stand-in throws when a test uses a part it did not swap', () => {
  const api = makeApiStandIns();

  expect(() => api.program.read()).toThrow('stand-in');
});
