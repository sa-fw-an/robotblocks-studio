// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import type { FeatureCheck } from '../../server-check/services';
import { startPlanet } from './start-planet';

const OFF: FeatureCheck = { isOn: false, reason: 'noAddress' };

test('the plugin loads and starts with only its needs', async () => {
  const kernel = await startPlanet(OFF);

  expect(kernel.turnedOff).toEqual([]);
});

test('stopping the plugin leaves nothing behind', async () => {
  const kernel = await startPlanet(OFF);

  kernel.stopPlugins();

  for (const added of Object.values(kernel.registry)) expect(added.size).toBe(0);
});
