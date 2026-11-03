import { defineBlock } from '@rbs/plugin-api';
import type { StageService } from '../../stage/services';
import { findTurtle } from '../turtles';

export default defineBlock({
  name: 'set-color',
  palette: 'pen',
  shape: 'command',
  // Draws a line in another color.
  example: {
    name: 'logic.start',
    inside: {
      do: [
        { name: 'turtle.set-color', slots: { color: 70 } },
        { name: 'turtle.forward', slots: { steps: 100 } },
      ],
    },
  },
  // A number is read as a hue, so 0 is red (04 §6.1).
  slots: { color: { type: 'stage.color', default: 0 } },
  run(ctx, { color }) {
    const read = ctx.service<StageService>('stage').readColor(color);
    if (read === undefined) return ctx.fail('notColor');
    const turtle = findTurtle(ctx);
    turtle.hue = read.hue;
    turtle.shade = read.shade;
    turtle.grey = read.grey;
  },
});
