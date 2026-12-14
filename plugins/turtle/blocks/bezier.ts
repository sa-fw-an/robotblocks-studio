import { defineBlock } from '@rbs/plugin-api';
import { bezierEndHeading, bezierMoves, lengthOf } from '../curves';
import { poseOf, sendMoved } from '../moved-message';
import { moveTurtle } from '../moving';
import { findTurtle, normalHeading } from '../turtles';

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
    moveTurtle(ctx, turtle, moves);
    sendMoved(ctx, from, { kind: 'bezier', x, y, length: lengthOf(moves) });
  },
});
