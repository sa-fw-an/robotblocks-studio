import { makeBaseStandIns } from '@rbs/kernel';
import { expect, test } from 'vitest';
import { makePlugin, startWithBase } from '../../../base/kernel/tests/test-plugins';
import contents from '../main';
import info from '../plugin';

function startWithOnlyItsNeeds() {
  return startWithBase(
    [makePlugin('music'), makePlugin('score'), { info, load: () => Promise.resolve(contents) }],
    ['music', 'score', info.name],
    makeBaseStandIns(),
  );
}

test('the plugin loads and starts with only its needs', async () => {
  const kernel = await startWithOnlyItsNeeds();

  expect(kernel.turnedOff).toEqual([]);
});

test('the plugin adds one exporter, "MIDI file", for .mid files', async () => {
  const kernel = await startWithOnlyItsNeeds();

  const exporter = kernel.registry.exporters.get('export-midi.midi');

  expect(exporter).toMatchObject({
    label: 'export-midi.label',
    extension: 'mid',
    mimeType: 'audio/midi',
  });
});

test('stopping the plugin leaves nothing behind', async () => {
  const kernel = await startWithOnlyItsNeeds();

  kernel.stopPlugins();

  for (const added of Object.values(kernel.registry)) expect(added.size).toBe(0);
});
