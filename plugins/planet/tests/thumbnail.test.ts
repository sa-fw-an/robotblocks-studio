import { makeBaseStandIns } from '@rbs/kernel';
import { expect, test, vi } from 'vitest';
import { makeServicePlugin, startWithBase } from '../../../base/kernel/tests/test-plugins';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import { makeThumbnail } from '../thumbnail';

test('a project that draws nothing has no picture, so its blocks show instead', async () => {
  const paint = vi.fn();
  const picture = { pictureAfter: () => ({ drawings: [] }), paint };
  const base = makeBaseStandIns();
  base.engine.renderHeadless = () =>
    Promise.resolve({ bookings: [], messages: [], endReason: 'finished', endTime: 0 });
  const stage = makeServicePlugin('stage', { 'stage.picture': picture });
  const kernel = await startWithBase([stage], ['stage'], base);

  expect(await makeThumbnail(kernel.apiFor('stage'), EMPTY_PROJECT)).toBeNull();
  expect(paint).not.toHaveBeenCalled();
});
