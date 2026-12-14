import { defineBlock } from '@rbs/plugin-api';
import { bezierEndHeading, bezierMoves, lengthOf } from '../curves';
import { poseOf, sendMoved } from '../moved-message';
import { moveTurtle } from '../moving';
import { findTurtle, normalHeading } from '../turtles';
import { wrapIntoRange } from '../wrap-into-range';

const HALF_TURN = 180;

export default defineBlock({
  name: 'bezier',
  palette: 'graphics',
  shape: 'command',
  slots: { x: { type: 'number', default: 0 }, y: { type: 'number', default: 100 } },
  run(ctx, { x, y }) {
    const turtle = findTurtle(ctx);
    const curve = {
      start: { x: turtle.x, y: turtle.y },
      control1: turtle.controlPoint1,
      control2: turtle.controlPoint2,
      end: { x, y },
    };
    const from = poseOf(turtle);
    const moves = bezierMoves(curve);
    turtle.heading = normalHeading(bezierEndHeading(curve));
    // Inside a note the turtle's picture turns to its new heading along the curve, the short way round.
    const turned = wrapIntoRange(turtle.heading - from.heading, -HALF_TURN, HALF_TURN);
    moveTurtle(ctx, turtle, moves, turned);
    sendMoved(ctx, from, { kind: 'bezier', x, y, length: lengthOf(moves) });
  },
});
