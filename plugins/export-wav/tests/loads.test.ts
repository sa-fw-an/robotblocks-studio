import { expect, test } from 'vitest';
import { startWav } from './start-wav';

test('the plugin adds one exporter, "WAV sound file", for .wav files', async () => {
  const { kernel } = await startWav();

  const exporter = kernel.registry.exporters.get('export-wav.wav');

  expect(exporter).toMatchObject({
    label: 'export-wav.label',
    extension: 'wav',
    mimeType: 'audio/wav',
  });
});
