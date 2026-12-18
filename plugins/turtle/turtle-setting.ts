import type { BlockCtx, Value } from '@rbs/plugin-api';
import type { StageService } from '../stage/services';
import { poseOf, sendMoved } from './moved-message';
import { moveTurtle, turnTo } from './moving';
import { findTurtle } from './turtles';

/** Moves the turtle to x and y, drawing a line if its pen is down, as `set-xy` does. */
export function setXY(ctx: BlockCtx, x: number, y: number): void {
  const turtle = findTurtle(ctx);
  const from = poseOf(turtle);
  moveTurtle(ctx, turtle, [{ dx: x - turtle.x, dy: y - turtle.y }]);
  sendMoved(ctx, from, { kind: 'setXY', x, y });
}

/** Turns the turtle to face this heading, as `set-heading` does. */
export function setHeading(ctx: BlockCtx, degrees: number): void {
  const from = poseOf(findTurtle(ctx));
  turnTo(ctx, degrees);
  sendMoved(ctx, from, { kind: 'setHeading', heading: degrees });
}

/** Sets the pen's hue, shade and grey from a colour or a hue number, as `set-color` does. False if it is no colour. */
export function setPenColor(ctx: BlockCtx, color: Value): boolean {
  const read = ctx.service<StageService>('stage').readColor(color);
  if (read === undefined) return false;
  const turtle = findTurtle(ctx);
  turtle.hue = read.hue;
  turtle.shade = read.shade;
  turtle.grey = read.grey;
  return true;
}
