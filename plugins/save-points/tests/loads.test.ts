import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import { expect, test } from 'vitest';
import contents from '../main';
import info from '../plugin';

function startWithOnlyItsNeeds() {
  return startPlugins({
    catalog: [{ info, load: () => Promise.resolve(contents) }],
    chosen: [info.name],
    base: makeBaseStandIns(),
    reportError: (error) => {
      throw error;
    },
  });
}

test('the plugin loads and starts with only its needs', async () => {
  const kernel = await startWithOnlyItsNeeds();

  expect(kernel.turnedOff).toEqual([]);
  expect(kernel.registry.tools.has('save-points.list')).toBe(true);
  expect(kernel.registry.projectMenuItems.has('save-points.open')).toBe(true);
});

test('the plugin gives the save-points.restore service', async () => {
  const kernel = await startWithOnlyItsNeeds();

  expect(kernel.apiFor(info.name).services.find('save-points.restore')).toBeDefined();
});

test('stopping the plugin leaves nothing behind', async () => {
  const kernel = await startWithOnlyItsNeeds();

  kernel.stopPlugins();

  for (const added of Object.values(kernel.registry)) expect(added.size).toBe(0);
});
