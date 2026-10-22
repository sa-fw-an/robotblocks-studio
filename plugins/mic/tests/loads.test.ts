import { expect, test } from 'vitest';
import { makeFakeMic, startMic } from './start-mic';

const SILENT = { loudness: 0, hz: 0, sureness: 0 };

test('the plugin loads and starts with only its needs', async () => {
  const { kernel } = await startMic(makeFakeMic(true, SILENT).mic);

  expect(kernel.turnedOff).toEqual([]);
});

test('stopping the plugin leaves nothing behind', async () => {
  const { kernel } = await startMic(makeFakeMic(true, SILENT).mic);

  kernel.stopPlugins();

  for (const added of Object.values(kernel.registry)) expect(added.size).toBe(0);
});
