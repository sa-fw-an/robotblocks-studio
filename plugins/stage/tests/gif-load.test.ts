// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from 'vitest';
import { loadImages, makeImageFinder } from '../sprite-images';
import type { PictureCache } from '../sprite-images';
import { writeGif } from './gif-bytes';
import { colorOf, fetched, GIF_URL, RED_THEN_BLUE, stubBrowserGif } from './gif-world';
import { startStageWorld } from './stage-world';

const STILL_GIF = writeGif({
  width: 1,
  height: 1,
  colors: [
    [255, 0, 0],
    [0, 0, 255],
    [0, 0, 0],
    [0, 0, 0],
  ],
  images: [{ width: 1, height: 1, indices: [0] }],
});

// A stand-in for the browser's own picture loader, which loads at once.
class LoadingImage extends EventTarget {
  naturalWidth = 7;
  naturalHeight = 5;
  set src(_url: string) {
    queueMicrotask(() => this.dispatchEvent(new Event('load')));
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
});

test('an animated GIF is decoded into its frames, with their delays and loop count', async () => {
  stubBrowserGif(RED_THEN_BLUE);

  const findImage = await loadImages([GIF_URL]);

  const animation = findImage(GIF_URL)?.animation;
  expect(animation?.frames.map((frame) => colorOf(frame.image))).toEqual(['red', 'blue']);
  expect(animation?.frames.map((frame) => frame.delay)).toEqual([50, 50]);
  expect(animation?.plays).toBe(Infinity);
});

test('a still GIF is loaded by the browser, as before', async () => {
  stubBrowserGif(STILL_GIF);
  vi.stubGlobal('Image', LoadingImage);

  const findImage = await loadImages(['blob:still']);

  expect(findImage('blob:still')).toMatchObject({ width: 7, height: 5 });
  expect(findImage('blob:still')?.animation).toBeUndefined();
});

test('the stage piece decodes each GIF once, however often it paints it', async () => {
  stubBrowserGif(RED_THEN_BLUE);
  const cache: PictureCache = new Map();
  const loaded = new Promise<void>((resolve) => {
    const findImage = makeImageFinder(cache, resolve);
    findImage(GIF_URL);
    findImage(GIF_URL);
  });

  await loaded;
  makeImageFinder(cache, () => undefined)(GIF_URL);

  expect(fetched.count).toBe(1);
});

test('opening another project lets go of the loaded pictures', async () => {
  stubBrowserGif(RED_THEN_BLUE);
  const world = await startStageWorld();
  await new Promise<void>((resolve) => {
    makeImageFinder(world.stage.pictures, resolve)(GIF_URL);
  });

  await world.openProject();

  expect(world.stage.pictures.size).toBe(0);
});
