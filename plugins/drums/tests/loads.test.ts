import { expect, test } from 'vitest';
import { startDrums } from './start-drums';

test('the plugin loads and starts with only its needs', async () => {
  const { kernel } = await startDrums();

  expect(kernel.turnedOff).toEqual([]);
});

test('stopping the plugin leaves nothing behind', async () => {
  const { kernel } = await startDrums();

  kernel.stopPlugins();

  for (const added of Object.values(kernel.registry)) expect(added.size).toBe(0);
});
