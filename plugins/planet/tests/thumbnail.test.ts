import { makeBaseStandIns } from '@rbs/kernel';
import { expect, test, vi } from 'vitest';
import { makeServicePlugin, startWithBase } from '../../../base/kernel/tests/test-plugins';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import { makeThumbnail } from '../thumbnail';

// Makes the picture of a project whose stage ends up with these sprites and no drawing.
async function pictureWith(sprites: readonly unknown[]) {
  const paint = vi.fn();
  const picture = { pictureAfter: () => ({ drawings: [], sprites }), paint };
  const base = makeBaseStandIns();
  base.engine.renderHeadless = () =>
    Promise.resolve({ bookings: [], messages: [], endReason: 'finished', endTime: 0 });
  const stage = makeServicePlugin('stage', { 'stage.picture': picture });
  const kernel = await startWithBase([stage], ['stage'], base);
  return { made: await makeThumbnail(kernel.apiFor('stage'), EMPTY_PROJECT), paint };
}

test('a project that draws nothing has no picture, so its blocks show instead', async () => {
  const { made, paint } = await pictureWith([{ sprite: { layer: 'actor' } }]);

  expect(made).toBeNull();
  expect(paint).not.toHaveBeenCalled();
});

test('a project that only shows a picture has a picture', async () => {
  class Canvas {
    getContext = () => ({});
    convertToBlob = () => Promise.resolve(new Blob(['png']));
  }
  vi.stubGlobal('OffscreenCanvas', Canvas);

  const { made } = await pictureWith([{ sprite: { layer: 'scene' } }]);

  expect(made).toMatch(/^data:image\/png/);
  vi.unstubAllGlobals();
});
