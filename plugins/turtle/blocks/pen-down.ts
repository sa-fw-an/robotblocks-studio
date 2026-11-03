import { defineBlock } from '@rbs/plugin-api';
import { findTurtle } from '../turtles';

export default defineBlock({
  name: 'pen-down',
  palette: 'pen',
  shape: 'command',
  // Draws a dashed line: the pen goes down to draw a dash, then up to leave a gap.
  example: {
    name: 'logic.repeat',
    slots: { times: 5 },
    inside: {
      do: [
        { name: 'turtle.pen-down' },
        { name: 'turtle.forward', slots: { steps: 20 } },
        { name: 'turtle.pen-up' },
        { name: 'turtle.forward', slots: { steps: 20 } },
      ],
    },
  },
  run(ctx) {
    findTurtle(ctx).isPenDown = true;
  },
});
