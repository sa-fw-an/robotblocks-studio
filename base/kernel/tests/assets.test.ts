import { expect, test } from 'vitest';
import { makeBaseStandIns } from '../src/index';
import { makePlugin, startWithBase } from './test-plugins';

test("every plugin reaches the base's one asset store", async () => {
  const assets = { ...makeBaseStandIns().assets };
  const kernel = await startWithBase(
    [makePlugin('media'), makePlugin('camera')],
    ['media', 'camera'],
    { ...makeBaseStandIns(), assets },
  );

  expect(kernel.apiFor('media').assets).toBe(assets);
  expect(kernel.apiFor('camera').assets).toBe(assets);
});
