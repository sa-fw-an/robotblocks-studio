import { expect, test } from 'vitest';
import { makeFakeDevices, startCamera } from './start-camera';

test('the plugin loads and starts with only its needs', async () => {
  const { kernel } = await startCamera(makeFakeDevices().devices);

  expect(kernel.turnedOff).toEqual([]);
});

test('stopping the plugin leaves nothing behind', async () => {
  const { kernel } = await startCamera(makeFakeDevices().devices);

  kernel.stopPlugins();

  for (const added of Object.values(kernel.registry)) expect(added.size).toBe(0);
});
