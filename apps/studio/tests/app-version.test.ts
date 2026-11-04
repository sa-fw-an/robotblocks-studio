import { expect, test } from 'vitest';
import studioPackage from '../package.json' with { type: 'json' };
import { APP_VERSION } from '../src/start-base';

test('saved projects carry the same version that Help ▸ About shows', () => {
  expect(APP_VERSION).toBe(studioPackage.version);
});
