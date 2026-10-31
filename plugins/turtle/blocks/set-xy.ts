import { defineBlock } from '@rbs/plugin-api';
import { poseOf, sendMoved } from '../moved-message';
import { moveTurtle } from '../moving';
import { findTurtle } from '../turtles';

export default defineBlock({
  name: 'set-xy',
  palette: 'graphics',
  shape: 'command',
  slots: { x: { type: 'number', default: 0 }, y: { type: 'number', default: 0 } },
  run(ctx, { x, y }) {
    const turtle = findTurtle(ctx);
    const from = poseOf(turtle);
    moveTurtle(ctx, turtle, [{ dx: x - turtle.x, dy: y - turtle.y }]);
    sendMoved(ctx, from, { kind: 'setXY', x, y });
  },
});
