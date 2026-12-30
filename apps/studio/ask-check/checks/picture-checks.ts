import type { Check } from '../ask-types';
import type { Played } from '../play-project';
import { countCorners, edgesOf, isCircle, isColor } from '../shapes';
import type { ColorName, Shape } from '../shapes';
import { hasCount } from './count-check';

// The stage is 1200 wide and 900 high, with its middle at 0, 0.
const STAGE_RIGHT = 600;
const STAGE_TOP = 450;
// A ground may reach over the edge, but most of the shapes must be on the stage.
const ON_STAGE_SHARE = 0.7;
// Seconds of tune left when the drawing starts, for the two to be together.
const LEAST_OVERLAP = 0.1;

export function drawsShapes(least: number, most?: number): Check {
  return hasCount('shapes', ({ shapes }) => shapes, least, most);
}

/** Each of these colors is in the drawing or the background. */
export function drawsColors(...names: readonly ColorName[]): Check {
  return ({ after: { shapes, background } }) => {
    const colors = [...shapes.map(({ color }) => color), ...(background ? [background] : [])];
    const missing = names.filter((name) => !colors.some((color) => isColor(color, name)));
    return missing.length === 0 ? undefined : `it draws nothing ${missing.join(' or ')}`;
  };
}

export function usesColors(least: number): Check {
  const find = ({ shapes }: Played) => [...new Set(shapes.map(({ color }) => color.join()))];
  return hasCount('colors', find, least);
}

export function drawsCircles(least: number): Check {
  return hasCount('circles', ({ shapes }) => shapes.filter(isCircle), least);
}

/** Closed shapes with this many corners, in one color if given. */
export function drawsPolygons(corners: number, least = 1, color?: ColorName): Check {
  const isWanted = (shape: Shape) =>
    countCorners(shape) === corners && (color === undefined || isColor(shape.color, color));
  const what = `${color ?? ''} shapes with ${corners} corners`;
  return hasCount(what, ({ shapes }) => shapes.filter(isWanted), least);
}

export const fillsNothing = hasCount(
  'filled shapes',
  ({ shapes }) => shapes.filter(({ kind }) => kind === 'fill'),
  0,
  0,
);

function isOnStage({ points }: Shape): boolean {
  const { left, right, bottom, top } = edgesOf(points);
  return Math.abs(left + right) <= 2 * STAGE_RIGHT && Math.abs(bottom + top) <= 2 * STAGE_TOP;
}

/** The whole drawing is at least this big, in stage units, and on the stage. */
export function fillsStage(width: number, height: number): Check {
  return ({ after: { shapes } }) => {
    if (shapes.length === 0) return 'it draws nothing';
    const onStage = shapes.filter(isOnStage).length;
    if (onStage < ON_STAGE_SHARE * shapes.length) return 'much of it is off the stage';
    const { left, right, bottom, top } = edgesOf(shapes.flatMap(({ points }) => points));
    if (right - left >= width && top - bottom >= height) return undefined;
    return `it is small: ${Math.round(right - left)} by ${Math.round(top - bottom)}`;
  };
}

/** These colors sit under each other in this order, from the top. */
export function stacksColors(...names: readonly ColorName[]): Check {
  return ({ after: { shapes } }) => {
    const heights = names.map((name) => {
      const middles = shapes
        .filter(({ kind, color }) => kind !== 'text' && isColor(color, name))
        .map(({ points }) => edgesOf(points))
        .map(({ bottom, top }) => (bottom + top) / 2);
      // With no such shape this is no number, which is never above another.
      return middles.reduce((sum, height) => sum + height, 0) / middles.length;
    });
    const isInOrder = heights
      .slice(1)
      .every((height, index) => (heights[index] ?? Number.NaN) > height);
    return isInOrder ? undefined : `it does not go ${names.join(', ')} from the top`;
  };
}

/** Words on the stage, printed or written by the turtle. */
export function writes(words: RegExp): Check {
  return ({ after: { shapes, printed } }) => {
    // One word can be written a letter or a syllable at a time, like "O-" and "mar".
    const written = [...shapes.map(({ text }) => text ?? ''), ...printed].map((text) =>
      text.replace(/-\s*$/, ''),
    );
    const isWritten = [...written, written.join(''), written.join(' ')].some((text) =>
      words.test(text),
    );
    return isWritten ? undefined : `it does not write ${String(words)}`;
  };
}

/** Circles drawn from left to right, or right to left, each bigger than the one before. */
export const drawsGrowingCircles: Check = ({ after }) => {
  const circles = after.shapes
    .filter(isCircle)
    .map(({ points }) => edgesOf(points))
    .map(({ left, right }) => ({ middle: (left + right) / 2, width: right - left }))
    .toSorted((first, second) => first.middle - second.middle);
  const steps = circles.slice(1).map(({ width }, index) => width - (circles[index]?.width ?? 0));
  const isGrowing = steps.every((step) => step > 0) || steps.every((step) => step < 0);
  return isGrowing ? undefined : 'its circles do not grow along the row';
};

/** A circle of one color, whole inside another shape of another color, and drawn after it. */
export function drawsCircleInside(outside: ColorName, inside: ColorName): Check {
  return ({ after: { shapes } }) => {
    const circles = shapes.filter((shape) => isCircle(shape) && isColor(shape.color, inside));
    const isInside = circles.some((circle) => {
      const inner = edgesOf(circle.points);
      return shapes.some((shape) => {
        const outer = edgesOf(shape.points);
        return (
          isColor(shape.color, outside) &&
          inner.left > outer.left &&
          inner.right < outer.right &&
          inner.bottom > outer.bottom - 1 &&
          inner.top < outer.top
        );
      });
    });
    return isInside ? undefined : `it has no ${inside} circle inside a ${outside} shape`;
  };
}

/** The picture starts before the tune ends. */
export const drawsWhileItPlays: Check = ({ after: { notes, shapes } }) => {
  const tuneEnd = Math.max(0, ...notes.map(({ at, length }) => at + length));
  const firstShape = Math.min(Infinity, ...shapes.map(({ at }) => at));
  return firstShape < tuneEnd - LEAST_OVERLAP ? undefined : 'it draws only after the tune';
};
