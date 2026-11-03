import { defineBlock } from '@rbs/plugin-api';
import { findTurtle } from '../turtles';

export default defineBlock({
  name: 'set-pen-size',
  palette: 'pen',
  shape: 'command',
  // Draws a thick line.
  example: {
    name: 'logic.start',
    inside: {
      do: [
        { name: 'turtle.set-pen-size', slots: { size: 20 } },
        { name: 'turtle.forward', slots: { steps: 100 } },
      ],
    },
  },
  slots: {
    size: {
      type: 'number',
      default: 5,
      rules: { min: 0 },
      quickPicks: [1, 5, 10, 20],
      whenBroken: 'fix',
    },
  },
  run(ctx, { size }) {
    findTurtle(ctx).penSize = size;
  },
});
