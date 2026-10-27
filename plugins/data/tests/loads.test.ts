import { expect, test } from 'vitest';
import { startData } from './start-data';

test('the plugin loads and starts with only its needs', async () => {
  const kernel = await startData();

  expect(kernel.turnedOff).toEqual([]);
});

test('stopping the plugin leaves nothing behind', async () => {
  const kernel = await startData();

  kernel.stopPlugins();

  for (const added of Object.values(kernel.registry)) expect(added.size).toBe(0);
});
