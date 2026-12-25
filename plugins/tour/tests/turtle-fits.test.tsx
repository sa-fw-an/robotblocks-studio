// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { SlidePicture } from '../pictures/slide-picture';
import { SLIDES } from '../slides';

afterEach(() => {
  cleanup();
});

function readNumbers(element: Element | null, name: string): number[] {
  return (element?.getAttribute(name)?.match(/-?[\d.]+/g) ?? []).map(Number);
}

// The turtle's place in its picture, how far it reaches when turned any way, and the part the picture shows.
function readPicture(turtle: Element) {
  const [x = NaN, y = NaN] = readNumbers(turtle, 'transform');
  const picture = turtle.closest('svg');
  const [left = NaN, top = NaN, width = NaN, height = NaN] = readNumbers(picture, 'viewBox');
  const reach =
    Math.max(Number(turtle.getAttribute('width')), Number(turtle.getAttribute('height'))) / 2;
  return { x, y, reach, left, top, right: left + width, bottom: top + height };
}

test('the whole turtle shows in every tour picture that has one', () => {
  const look = { turtlePicture: 'turtle.svg', background: undefined };
  let turtleCount = 0;
  for (const { name, picture } of SLIDES) {
    const { container } = render(
      <SlidePicture name={picture} parts={{ find: (key) => key, look }} />,
    );
    for (const turtle of container.querySelectorAll('image[href="turtle.svg"]')) {
      const { x, y, reach, left, top, right, bottom } = readPicture(turtle);
      turtleCount += 1;
      expect(x - reach, name).toBeGreaterThanOrEqual(left);
      expect(x + reach, name).toBeLessThanOrEqual(right);
      expect(y - reach, name).toBeGreaterThanOrEqual(top);
      expect(y + reach, name).toBeLessThanOrEqual(bottom);
    }
    cleanup();
  }
  expect(turtleCount).toBeGreaterThan(2);
});
