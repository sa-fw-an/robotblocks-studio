import { defineBlock } from '@rbs/plugin-api';
import { sendMoved } from '../moved-message';
import { moveTurtle } from '../moving';
import { findTurtle } from '../turtles';

export default defineBlock({
  name: 'set-xy',
  palette: 'graphics',
  shape: 'command',
  slots: { x: { type: 'number', default: 0 }, y: { type: 'number', default: 0 } },
  run(ctx, { x, y }) {
    const turtle = findTurtle(ctx);
    moveTurtle(ctx, turtle, [{ dx: x - turtle.x, dy: y - turtle.y }]);
    sendMoved(ctx, { kind: 'setXY', x, y });
  },
});
