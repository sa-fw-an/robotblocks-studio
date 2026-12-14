import type { BlockCtx } from '@rbs/plugin-api';
import type { Turtle } from './memory';
import { findTurtle } from './turtles';

/** What one move block did, with the numbers it used, for the `turtle.moved` message. */
type Moved =
  | { kind: 'forward' | 'back' | 'left' | 'right'; amount: number }
  | { kind: 'arc'; angle: number; radius: number }
  | { kind: 'setHeading'; heading: number }
  | { kind: 'setXY'; x: number; y: number }
  // `length` is how far the curve went, in steps, so a count of steps follows the curve, not the straight way.
  | { kind: 'bezier'; x: number; y: number; length: number };

/** Where a turtle stands and which way it faces, for the `from` and `to` of `turtle.moved`. */
type Pose = { x: number; y: number; heading: number };

/** The turtle's pose right now. A move block reads it before it moves, as its `from`. */
export function poseOf(turtle: Turtle): Pose {
  return { x: turtle.x, y: turtle.y, heading: turtle.heading };
}

/** Says what a move block did, where the turtle went and whether its pen drew, for the Live score. */
export function sendMoved(ctx: BlockCtx, from: Pose, moved: Moved): void {
  const turtle = findTurtle(ctx);
  ctx.send('turtle.moved', {
    thread: ctx.thread.id,
    block: ctx.block,
    ...moved,
    from,
    to: poseOf(turtle),
    isPenDown: turtle.isPenDown,
  });
}
