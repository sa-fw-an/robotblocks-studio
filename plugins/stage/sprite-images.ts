import { closeFrames, loadAnimatedGif } from './gif-load';
import type { FindImage } from './paint-sprites';
import type { SpriteImage } from './sprite-frames';

/** Sprite pictures by URL, loaded once and kept by the stage, so each animated GIF is decoded once. */
export type PictureCache = Map<string, SpriteImage | 'loading'>;

function loadImage(url: string): Promise<SpriteImage | undefined> {
  return new Promise((resolve) => {
    const image = new Image();
    image.addEventListener('load', () => {
      resolve({ image, width: image.naturalWidth, height: image.naturalHeight });
    });
    // A picture that can't load is left out, as the stage piece leaves out one still loading.
    image.addEventListener('error', () => {
      resolve(undefined);
    });
    image.src = url;
  });
}

// The browser's own picture shows only the first frame of a GIF on a canvas, so animated ones are decoded here.
async function loadSpriteImage(url: string): Promise<SpriteImage | undefined> {
  return (await loadAnimatedGif(url)) ?? (await loadImage(url));
}

/** Loads each sprite picture once into the cache, and calls `loaded` when one is ready to paint. */
export function makeImageFinder(cache: PictureCache, loaded: () => void): FindImage {
  return (url) => {
    const known = cache.get(url);
    if (known !== undefined) return known === 'loading' ? undefined : known;
    cache.set(url, 'loading');
    void loadSpriteImage(url).then((image) => {
      if (image === undefined) return;
      cache.set(url, image);
      loaded();
    });
    return undefined;
  };
}

/** Empties the cache and lets go of every decoded GIF frame in it. */
export function forgetPictures(cache: PictureCache): void {
  for (const picture of cache.values()) {
    if (picture !== 'loading') closeFrames(picture);
  }
  cache.clear();
}

/** Loads every sprite picture first, for a one-off paint like an export. */
export async function loadImages(urls: readonly string[]): Promise<FindImage> {
  const images = new Map<string, SpriteImage>();
  for (const url of new Set(urls)) {
    const loaded = await loadSpriteImage(url);
    if (loaded !== undefined) images.set(url, loaded);
  }
  return (url) => images.get(url);
}
