import { expect, test } from 'vitest';
import { startSensors } from './start-sensors';

test('the plugin loads and starts with only its needs', async () => {
  const { kernel } = await startSensors();

  expect(kernel.turnedOff).toEqual([]);
});

test('stopping the plugin leaves nothing behind, and it stops hearing the pointer', async () => {
  const { kernel, stage } = await startSensors();
  expect(stage.listenerCount()).toBe(1);

  kernel.stopPlugins();

  for (const added of Object.values(kernel.registry)) expect(added.size).toBe(0);
  expect(stage.listenerCount()).toBe(0);
});
