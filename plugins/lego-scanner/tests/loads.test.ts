import { makeBaseStandIns } from '@rbs/kernel';
import { expect, test } from 'vitest';
import { makePlugin, startWithBase } from '../../../base/kernel/tests/test-plugins';
import contents from '../main';
import info from '../plugin';

// The camera and drums are optional needs, so they are left out: the plugin must start without them.
function startWithOnlyItsNeeds() {
  return startWithBase(
    [
      { info, load: () => Promise.resolve(contents) },
      makePlugin('tools', { contents: { palettes: [{ name: 'tools', color: 'tools' }] } }),
      makePlugin('music'),
      makePlugin('sound'),
      makePlugin('logic'),
    ],
    [info.name],
    makeBaseStandIns(),
  );
}

test('the plugin loads and starts with only its needs, without the camera or drums', async () => {
  const kernel = await startWithOnlyItsNeeds();

  expect(kernel.turnedOff).toEqual([]);
  expect(kernel.registry.tools.has('lego-scanner.scanner')).toBe(true);
  expect(kernel.registry.blocks.has('lego-scanner.lego-scanner')).toBe(true);
});

test('stopping the plugin leaves nothing behind', async () => {
  const kernel = await startWithOnlyItsNeeds();

  kernel.stopPlugins();

  for (const added of Object.values(kernel.registry)) expect(added.size).toBe(0);
});
