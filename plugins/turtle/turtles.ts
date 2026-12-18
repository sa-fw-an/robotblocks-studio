import type { BlockCtx, BlockId } from '@rbs/plugin-api';
import type { StagePen } from '../stage/services';
import memory from './memory';
import type { Turtle } from './memory';
import { startPlaceOf } from './start-places';
import { wrapIntoRange } from './wrap-into-range';

export const HUE_STEP_PER_TURTLE = 10;
export const PEN_COLORS = 10;
const HOME_SHADE = 50;
const HOME_GREY = 100;
const HOME_PEN_SIZE = 5;
const HOME_FONT = 'sans-serif';
// The bezier control points a new turtle starts with, so lessons draw the same curves.
const HOME_CONTROL_POINT_1 = { x: 100, y: 75 };
const HOME_CONTROL_POINT_2 = { x: 100, y: 25 };
const DEGREES_IN_A_TURN = 360;

/** A turtle at home: centre, facing up, pen down, size 5, and a pen colour by turtle number. */
export function makeTurtleAtHome(stack: string, number: number): Turtle {
  return {
    stack,
    number,
    shell: number % PEN_COLORS,
    x: 0,
    y: 0,
    heading: 0,
    isPenDown: true,
    hue: (number % PEN_COLORS) * HUE_STEP_PER_TURTLE,
    shade: HOME_SHADE,
    grey: HOME_GREY,
    translucency: 0,
    penSize: HOME_PEN_SIZE,
    font: HOME_FONT,
    controlPoint1: { ...HOME_CONTROL_POINT_1 },
    controlPoint2: { ...HOME_CONTROL_POINT_2 },
  };
}

/** The turtle of this stack. It is made the first time it is used, at its start place: where it was dragged, or home. */
export function turtleOfStack(
  ctx: Pick<BlockCtx, 'sharedMemory' | 'program'>,
  stack: BlockId,
): Turtle {
  const turtles = ctx.sharedMemory(memory).turtles;
  const found = turtles[stack];
  if (found !== undefined) return found;
  const atHome = makeTurtleAtHome(stack, Object.keys(turtles).length);
  const made = { ...atHome, ...startPlaceOf(ctx.program.read(), stack) };
  turtles[stack] = made;
  return made;
}

/** The turtle this thread drives: its own stack's, unless ensemble's `as-thread` lent it another. */
export function findTurtle(ctx: BlockCtx): Turtle {
  return turtleOfStack(ctx, ctx.memory(memory).turtle);
}

/** The turtle's pen as the stage draws it. */
export function penOf(turtle: Turtle): StagePen {
  const color = { hue: turtle.hue, shade: turtle.shade, grey: turtle.grey };
  return { color, translucency: turtle.translucency, size: turtle.penSize };
}

/** Any angle in degrees as 0 up to (not including) 360. */
export function normalHeading(degrees: number): number {
  return wrapIntoRange(degrees, 0, DEGREES_IN_A_TURN);
}
