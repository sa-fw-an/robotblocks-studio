import { expect, test } from 'vitest';
import { startSensors } from './start-sensors';

test('stopping the plugin stops it hearing the pointer', async () => {
  const { kernel, stage } = await startSensors();
  expect(stage.listenerCount()).toBe(1);

  kernel.stopPlugins();

  expect(stage.listenerCount()).toBe(0);
});
