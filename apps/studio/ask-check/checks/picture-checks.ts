import type { Check, JudgedOutcome } from '../ask-types';
import { countCorners, edgesOf, isCircle, isColor } from '../shapes';
import type { ColorName, Shape } from '../shapes';

// The stage is 1200 wide and 900 high, with its middle at 0, 0.
const STAGE_RIGHT = 600;
const STAGE_TOP = 450;
// A ground may reach over the edge, but most of the shapes must be on the stage.
const ON_STAGE_SHARE = 0.7;
// Seconds of tune left when the drawing starts, for the two to be together.
const LEAST_OVERLAP = 0.1;

export function drawsShapes(least: number): Check {
  return ({ after }) =>
    after.shapes.length >= least
      ? undefined
      : `it draws ${after.shapes.length} shapes, not ${least} or more`;
}

export const drawsNothing: Check = ({ after }) =>
  after.shapes.length === 0 ? undefined : `it draws ${after.shapes.length} shapes`;

/** Each of these colours is in the drawing or the background. */
export function drawsColors(...names: readonly ColorName[]): Check {
  return ({ after: { shapes, background } }) => {
    const colors = [...shapes.map(({ color }) => color), ...(background ? [background] : [])];
    const missing = names.filter((name) => !colors.some((color) => isColor(color, name)));
    return missing.length === 0 ? undefined : `it draws nothing ${missing.join(' or ')}`;
  };
}

export function usesColors(least: number): Check {
  return ({ after: { shapes } }) => {
    const count = new Set(shapes.map(({ color }) => color.join())).size;
    return count >= least ? undefined : `it draws in ${count} colors, not ${least} or more`;
  };
}

export function drawsCircles(least: number): Check {
  return ({ after }) => {
    const count = after.shapes.filter(isCircle).length;
    return count >= least ? undefined : `it draws ${count} circles, not ${least}`;
  };
}

/** Closed shapes with this many corners, in one colour if given. */
export function drawsPolygons(corners: number, least = 1, color?: ColorName): Check {
  return ({ after }) => {
    const count = after.shapes.filter(
      (shape) =>
        countCorners(shape) === corners && (color === undefined || isColor(shape.color, color)),
    ).length;
    if (count >= least) return undefined;
    return `it draws ${count} ${color ?? ''} shapes with ${corners} corners, not ${least}`;
  };
}

function onStageShare(shapes: readonly Shape[]): number {
  const onStage = shapes.filter(({ points }) => {
    const { left, right, bottom, top } = edgesOf(points);
    const [x, y] = [(left + right) / 2, (bottom + top) / 2];
    return Math.abs(x) <= STAGE_RIGHT && Math.abs(y) <= STAGE_TOP;
  });
  return onStage.length / shapes.length;
}

/** The whole drawing is at least this big, in stage units, and on the stage. */
export function fillsStage(width: number, height: number): Check {
  return ({ after: { shapes } }) => {
    if (shapes.length === 0) return 'it draws nothing';
    if (onStageShare(shapes) < ON_STAGE_SHARE) return 'much of it is off the stage';
    const { left, right, bottom, top } = edgesOf(shapes.flatMap(({ points }) => points));
    if (right - left >= width && top - bottom >= height) return undefined;
    return `it is small: ${Math.round(right - left)} by ${Math.round(top - bottom)}`;
  };
}

function middleHeight({ after }: JudgedOutcome, name: ColorName): number | undefined {
  const heights = after.shapes
    .filter(({ kind, color }) => kind !== 'text' && isColor(color, name))
    .map(({ points }) => edgesOf(points))
    .map(({ bottom, top }) => (bottom + top) / 2);
  return heights.length === 0 ? undefined : heights.reduce((sum, y) => sum + y, 0) / heights.length;
}

/** These colours sit under each other in this order, from the top. */
export function stacksColors(...names: readonly ColorName[]): Check {
  return (outcome) => {
    const heights = names.map((name) => middleHeight(outcome, name));
    const isInOrder = heights.every((height, index) => {
      const above = heights[index - 1];
      return height !== undefined && (index === 0 || (above !== undefined && above > height));
    });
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

/** A circle of one colour, whole inside another shape of another colour, and drawn after it. */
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

export const fillsNothing: Check = ({ after }) => {
  const filled = after.shapes.filter(({ kind }) => kind === 'fill').length;
  return filled === 0 ? undefined : `it fills ${filled} shapes`;
};

/** The picture starts before the tune ends. */
export const drawsWhileItPlays: Check = ({ after: { notes, shapes } }) => {
  const tuneEnd = Math.max(0, ...notes.map(({ at, length }) => at + length));
  const firstShape = Math.min(Infinity, ...shapes.map(({ at }) => at));
  return firstShape < tuneEnd - LEAST_OVERLAP ? undefined : 'it draws only after the tune';
};
