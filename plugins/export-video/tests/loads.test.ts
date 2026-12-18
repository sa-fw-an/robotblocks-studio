import { expect, test } from 'vitest';
import english from '../text/en.json' with { type: 'json' };
import { startVideo } from './start-video';

test('the plugin loads and starts with only its needs', async () => {
  const { kernel } = await startVideo(false);

  expect(kernel.turnedOff).toEqual([]);
});

test('the plugin adds one exporter, "Stage video, made from the blocks (MP4)", for .mp4 files', async () => {
  const { kernel } = await startVideo(false);

  const exporter = kernel.registry.exporters.get('export-video.mp4');

  expect(exporter).toMatchObject({
    label: 'export-video.label',
    extension: 'mp4',
    mimeType: 'video/mp4',
  });
});

test('stopping the plugin leaves nothing behind', async () => {
  const { kernel } = await startVideo(true);

  kernel.stopPlugins();

  for (const added of Object.values(kernel.registry)) expect(added.size).toBe(0);
});

test('the export and the live recording have names that say how they differ', () => {
  expect(english.label).toBe('Stage video, made from the blocks (MP4)');
  expect(english.record.label).toBe('Record a live video');
});
