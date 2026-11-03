// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { frameAt, playsOf, shownDelay } from '../sprite-frames';
import type { SpriteImage } from '../sprite-frames';

const IMAGES: CanvasImageSource[] = [new Image(), new Image(), new Image()];
// Three frames of 0.1 s, 0.2 s and 0.1 s.
const DELAYS = [10, 20, 10];

function animated(plays: number): SpriteImage {
  const frames = IMAGES.map((image, index) => ({ image, delay: DELAYS[index] ?? 0 }));
  return {
    image: frames[0]?.image ?? new Image(),
    width: 10,
    height: 10,
    animation: { frames, plays },
  };
}

// Which of the three frames shows, by number, so equal-looking pictures can't be mixed up.
function frameNumbersAt(picture: SpriteImage, times: number[]): number[] {
  return times.map((seconds) => IMAGES.indexOf(frameAt(picture, seconds)));
}

test('a still picture shows itself at every run time', () => {
  const image = new Image();
  const still = { image, width: 10, height: 10 };

  expect(frameAt(still, 99)).toBe(image);
});

test('an animated picture changes frame exactly when each delay ends', () => {
  const shown = frameNumbersAt(animated(Infinity), [0, 0.09, 0.1, 0.29, 0.3, 0.39]);

  expect(shown).toEqual([0, 0, 1, 1, 2, 2]);
});

test('a run time like 0.57 s, not exact in floating point, still picks the right frame', () => {
  expect(frameNumbersAt(animated(Infinity), [0.57])).toEqual([1]);
});

test('a GIF that loops forever starts again after its last frame', () => {
  expect(frameNumbersAt(animated(Infinity), [0.4, 40.5])).toEqual([0, 1]);
});

test('a GIF that has played all its times keeps its last frame', () => {
  expect(frameNumbersAt(animated(2), [0.45, 0.75, 0.8, 60])).toEqual([0, 2, 2, 2]);
});

test('before a picture shows, its first frame is used', () => {
  expect(frameNumbersAt(animated(Infinity), [-1])).toEqual([0]);
});

test('a delay of 0 or 1 hundredths shows for 10, as in browsers', () => {
  expect([shownDelay(0), shownDelay(1), shownDelay(2), shownDelay(50)]).toEqual([10, 10, 2, 50]);
});

test('no loop count plays once, 0 plays forever, and 1 plays twice', () => {
  expect([playsOf(undefined), playsOf(0), playsOf(1)]).toEqual([1, Infinity, 2]);
});
