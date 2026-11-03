const HUNDREDTHS_PER_SECOND = 100;
// Run times like 0.57 s are 56.999… hundredths in floating point, so they are rounded to this first.
const ROUNDING_STEPS = 1000;
// Browsers show a delay of 0 or 1 hundredths as 10, so a GIF made for them plays at the same speed here.
const SHORTEST_DELAY = 2;
const BROWSER_DELAY = 10;

/** One frame of an animated picture and how long it shows, in hundredths of a second. */
type SpriteFrame = { image: CanvasImageSource; delay: number };

/** A sprite's picture once it has loaded, with its size in pixels so it keeps its shape. */
export type SpriteImage = {
  // The still picture, or the first frame of an animated one.
  image: CanvasImageSource;
  width: number;
  height: number;
  // Only an animated GIF has these. `plays` is how many times the frames play: Infinity for forever.
  animation?: { frames: readonly SpriteFrame[]; plays: number };
};

/** The delay a frame shows for, in hundredths of a second, from the delay its GIF file gives. */
export function shownDelay(fileDelay: number): number {
  return fileDelay < SHORTEST_DELAY ? BROWSER_DELAY : fileDelay;
}

// The loop count says how many times to play again after the first, and 0 means forever, as browsers read it.
/** How many times a GIF's frames play, from its loop count; a file with none plays once. */
export function playsOf(loopCount: number | undefined): number {
  if (loopCount === undefined) return 1;
  return loopCount === 0 ? Infinity : loopCount + 1;
}

function toHundredths(seconds: number): number {
  const rounded = Math.round(seconds * HUNDREDTHS_PER_SECOND * ROUNDING_STEPS) / ROUNDING_STEPS;
  return Math.floor(rounded);
}

/** The frame a picture shows this many seconds of run time after it first showed. An animation that has ended keeps its last frame. */
export function frameAt(picture: SpriteImage, seconds: number): CanvasImageSource {
  const animation = picture.animation;
  if (animation === undefined) return picture.image;
  const loopLength = animation.frames.reduce((total, frame) => total + frame.delay, 0);
  const played = Math.max(0, toHundredths(seconds));
  const lastFrame = animation.frames.at(-1)?.image ?? picture.image;
  if (played >= loopLength * animation.plays) return lastFrame;
  let left = played % loopLength;
  for (const frame of animation.frames) {
    if (left < frame.delay) return frame.image;
    left -= frame.delay;
  }
  return picture.image;
}
