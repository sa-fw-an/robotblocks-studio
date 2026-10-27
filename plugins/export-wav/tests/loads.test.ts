import { expect, test } from 'vitest';
import { startWav } from './start-wav';

test('the plugin loads and starts with only its needs', async () => {
  const { kernel } = await startWav();

  expect(kernel.turnedOff).toEqual([]);
});

test('the plugin adds one exporter, "WAV sound file", for .wav files', async () => {
  const { kernel } = await startWav();

  const exporter = kernel.registry.exporters.get('export-wav.wav');

  expect(exporter).toMatchObject({
    label: 'export-wav.label',
    extension: 'wav',
    mimeType: 'audio/wav',
  });
});

test('stopping the plugin leaves nothing behind', async () => {
  const { kernel } = await startWav();

  kernel.stopPlugins();

  for (const added of Object.values(kernel.registry)) expect(added.size).toBe(0);
});
