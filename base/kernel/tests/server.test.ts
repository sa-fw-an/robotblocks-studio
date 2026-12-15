import { expect, test } from 'vitest';
import { makeBaseStandIns } from '../src/index';
import { makePlugin, startTestPlugins, startWithBase } from './test-plugins';

test("api.server gives the base's server address", async () => {
  const base = makeBaseStandIns();
  base.server.address = () => 'http://localhost:8787';
  const kernel = await startWithBase([makePlugin('share')], ['share'], base);

  expect(kernel.apiFor('share').server.address()).toBe('http://localhost:8787');
});

test('with no upper layers, as in a loads test, no server is set', async () => {
  const kernel = await startTestPlugins([makePlugin('share')], ['share']);

  expect(kernel.apiFor('share').server.address()).toBeNull();
});
