import { makeBaseStandIns } from '@rbs/kernel';
import { expect, test } from 'vitest';
import { startWithBase } from '../../../base/kernel/tests/test-plugins';
import contents from '../main';
import info from '../plugin';

function startWithOnlyItsNeeds() {
  return startWithBase(
    [{ info, load: () => Promise.resolve(contents) }],
    [info.name],
    makeBaseStandIns(),
  );
}

test('the plugin gives the save-points.restore service', async () => {
  const kernel = await startWithOnlyItsNeeds();

  expect(kernel.apiFor(info.name).services.find('save-points.restore')).toBeDefined();
});
