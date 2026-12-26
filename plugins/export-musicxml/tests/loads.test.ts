import { makeBaseStandIns } from '@rbs/kernel';
import { expect, test } from 'vitest';
import { makePlugin, startWithBase } from '../../../base/kernel/tests/test-plugins';
import contents from '../main';
import info from '../plugin';

function startWithOnlyItsNeeds() {
  return startWithBase(
    [
      makePlugin('music'),
      makePlugin('score'),
      makePlugin('logic'),
      { info, load: () => Promise.resolve(contents) },
    ],
    ['music', 'score', 'logic', info.name],
    makeBaseStandIns(),
  );
}

test('the plugin loads with only its needs and adds its exporter to the Export list', async () => {
  const kernel = await startWithOnlyItsNeeds();

  expect(kernel.registry.exporters.get('export-musicxml.musicxml')?.extension).toBe('musicxml');
});
