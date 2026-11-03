import { defineBlock } from '@rbs/plugin-api';
import { poseOf, sendMoved } from '../moved-message';
import { moveForward } from '../moving';
import { STEPS_SLOT } from '../slots';
import { findTurtle } from '../turtles';

export default defineBlock({
  name: 'forward',
  palette: 'graphics',
  shape: 'command',
  // Draws a square.
  example: {
    name: 'logic.repeat',
    slots: { times: 4 },
    inside: {
      do: [
        { name: 'turtle.forward', slots: { steps: 100 } },
        { name: 'turtle.right', slots: { degrees: 90 } },
      ],
    },
  },
  slots: { steps: STEPS_SLOT },
  run(ctx, { steps }) {
    const from = poseOf(findTurtle(ctx));
    moveForward(ctx, steps);
    sendMoved(ctx, from, { kind: 'forward', amount: steps });
  },
});
