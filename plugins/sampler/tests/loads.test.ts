import { expect, test } from 'vitest';
import { samplerProject, startSampler } from './start-sampler';

test('the plugin loads and starts with only its needs', async () => {
  const { kernel } = await startSampler(samplerProject());

  expect(kernel.turnedOff).toEqual([]);
});

test('stopping the plugin leaves nothing behind', async () => {
  const { kernel } = await startSampler(samplerProject());

  kernel.stopPlugins();

  for (const added of Object.values(kernel.registry)) expect(added.size).toBe(0);
});
