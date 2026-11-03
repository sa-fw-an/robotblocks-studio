import { defineBlock } from '@rbs/plugin-api';
import { findTurtle } from '../turtles';

export default defineBlock({
  name: 'pen-down',
  palette: 'pen',
  shape: 'command',
  // Moves without drawing, then draws again.
  example: {
    name: 'logic.start',
    inside: {
      do: [
        { name: 'turtle.pen-up' },
        { name: 'turtle.forward', slots: { steps: 50 } },
        { name: 'turtle.pen-down' },
        { name: 'turtle.forward', slots: { steps: 50 } },
      ],
    },
  },
  run(ctx) {
    findTurtle(ctx).isPenDown = true;
  },
});
