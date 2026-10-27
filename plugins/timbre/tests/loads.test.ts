import { expect, test } from 'vitest';
import { startTimbre, timbreProject } from './start-timbre';

test('the plugin loads and starts with only its needs', async () => {
  const { kernel } = await startTimbre(timbreProject('custom'));

  expect(kernel.turnedOff).toEqual([]);
});

test('stopping the plugin leaves nothing behind', async () => {
  const { kernel } = await startTimbre(timbreProject('custom'));

  kernel.stopPlugins();

  for (const added of Object.values(kernel.registry)) expect(added.size).toBe(0);
});
