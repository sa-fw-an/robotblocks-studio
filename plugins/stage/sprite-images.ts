import type { FindImage, SpriteImage } from './paint-sprites';

/** Loads each sprite picture once, by URL, and calls `loaded` when one is ready to paint. */
export function makeImageFinder(loaded: () => void): FindImage {
  const images = new Map<string, SpriteImage | 'loading'>();
  return (url) => {
    const known = images.get(url);
    if (known !== undefined) return known === 'loading' ? undefined : known;
    images.set(url, 'loading');
    const image = new Image();
    image.addEventListener('load', () => {
      images.set(url, { image, width: image.naturalWidth, height: image.naturalHeight });
      loaded();
    });
    image.src = url;
    return undefined;
  };
}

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

/** Loads every sprite picture first, for a one-off paint like an export. */
export async function loadImages(urls: readonly string[]): Promise<FindImage> {
  const images = new Map<string, SpriteImage>();
  for (const url of new Set(urls)) {
    const loaded = await loadImage(url);
    if (loaded !== undefined) images.set(url, loaded);
  }
  return (url) => images.get(url);
}
