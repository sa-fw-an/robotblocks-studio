import { makeBaseStandIns } from '@rbs/kernel';
import { expect, test } from 'vitest';
import { makePlugin, startWithBase } from '../../../base/kernel/tests/test-plugins';
import contents from '../main';
import info from '../plugin';

// The tool block sits in the tools plugin's palette, so the stand-in has that palette.
function startWithOnlyItsNeeds() {
  return startWithBase(
    [
      { info, load: () => Promise.resolve(contents) },
      makePlugin('tools', { contents: { palettes: [{ name: 'tools', color: 'tools' }] } }),
      makePlugin('music'),
      makePlugin('sound'),
    ],
    [info.name],
    makeBaseStandIns(),
  );
}

test('the meter tool shows a circle cut into beats, unlike the metronome on the meter palette', async () => {
  const kernel = await startWithOnlyItsNeeds();

  expect(kernel.registry.tools.get('meter-tool.meter')?.icon).toBe('dividedCircle');
});
