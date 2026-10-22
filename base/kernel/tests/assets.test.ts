import { expect, test } from 'vitest';
import { makeBaseStandIns, startPlugins } from '../src/index';
import { makePlugin } from './test-plugins';

test("every plugin reaches the base's one asset store", async () => {
  const assets = { ...makeBaseStandIns().assets };
  const kernel = await startPlugins({
    catalog: [makePlugin('media'), makePlugin('camera')],
    chosen: ['media', 'camera'],
    base: { ...makeBaseStandIns(), assets },
    reportError: (error) => {
      throw error;
    },
  });

  expect(kernel.apiFor('media').assets).toBe(assets);
  expect(kernel.apiFor('camera').assets).toBe(assets);
});
