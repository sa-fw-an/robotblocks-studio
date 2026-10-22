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
