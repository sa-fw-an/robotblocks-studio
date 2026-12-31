import { makeBaseStandIns } from '@rbs/kernel';
import { expect, test, vi } from 'vitest';
import { startWithBase } from '../../../base/kernel/tests/test-plugins';
import contents from '../main';
import info from '../plugin';

function startWithOnlyItsNeeds(base = makeBaseStandIns()) {
  return startWithBase([{ info, load: () => Promise.resolve(contents) }], [info.name], base);
}

test('the plugin gives the save-points.restore service', async () => {
  const kernel = await startWithOnlyItsNeeds();

  expect(kernel.apiFor(info.name).services.find('save-points.restore')).toBeDefined();
});

test('Save points in the project menu opens the tool', async () => {
  const open = vi.fn();
  const base = makeBaseStandIns();
  const kernel = await startWithOnlyItsNeeds({ ...base, tools: { ...base.tools, open } });

  contents.projectMenuItems?.[0]?.act(kernel.apiFor(info.name));

  expect(open.mock.calls).toEqual([['save-points.list', undefined]]);
});
