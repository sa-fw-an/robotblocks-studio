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

test('the plugin adds one exporter, "MIDI file", for .mid files', async () => {
  const kernel = await startWithOnlyItsNeeds();

  const exporter = kernel.registry.exporters.get('export-midi.midi');

  expect(exporter).toMatchObject({
    label: 'export-midi.label',
    extension: 'mid',
    mimeType: 'audio/midi',
  });
});
