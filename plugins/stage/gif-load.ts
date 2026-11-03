import { composeFrames } from './gif-frames';
import { readGif } from './gif-read';
import type { GifFile } from './gif-read';
import { playsOf, shownDelay } from './sprite-frames';
import type { SpriteImage } from './sprite-frames';

async function readAnimatedGif(url: string): Promise<GifFile | undefined> {
  const response = await fetch(url);
  const file = readGif(new Uint8Array(await response.arrayBuffer()));
  return file !== undefined && file.images.length > 1 ? file : undefined;
}

async function makeAnimation(file: GifFile): Promise<SpriteImage | undefined> {
  const frames = await Promise.all(
    composeFrames(file).map(async ({ pixels, delay }) => ({
      image: await createImageBitmap(new ImageData(pixels, file.width, file.height)),
      delay: shownDelay(delay),
    })),
  );
  const first = frames[0];
  if (first === undefined) return undefined;
  const animation = { frames, plays: playsOf(file.loopCount) };
  return { image: first.image, width: file.width, height: file.height, animation };
}

/** Loads an animated GIF's frames from its URL. Undefined for any other picture, which the browser loads as before. */
export async function loadAnimatedGif(url: string): Promise<SpriteImage | undefined> {
  try {
    const file = await readAnimatedGif(url);
    return file === undefined ? undefined : await makeAnimation(file);
  } catch {
    // A file the stage can't fetch or read is left to the browser, which shows what it can: its first frame.
    return undefined;
  }
}

/** Lets go of an animated GIF's frames at once, rather than whenever the browser cleans up. */
export function closeFrames(picture: SpriteImage): void {
  for (const frame of picture.animation?.frames ?? []) {
    if (frame.image instanceof ImageBitmap) frame.image.close();
  }
}
