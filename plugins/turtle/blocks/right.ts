import { defineBlock } from '@rbs/plugin-api';
import { poseOf, sendMoved } from '../moved-message';
import { angleSlot } from '../slots';
import { turnTo } from '../moving';
import { findTurtle } from '../turtles';

export default defineBlock({
  name: 'right',
  palette: 'graphics',
  shape: 'command',
  // Draws a triangle: three turns of 120 make one full turn.
  example: {
    name: 'logic.repeat',
    slots: { times: 3 },
    inside: {
      do: [
        { name: 'turtle.forward', slots: { steps: 100 } },
        { name: 'turtle.right', slots: { degrees: 120 } },
      ],
    },
  },
  slots: { degrees: angleSlot(90) },
  run(ctx, { degrees }) {
    const from = poseOf(findTurtle(ctx));
    turnTo(ctx, from.heading + degrees);
    sendMoved(ctx, from, { kind: 'right', amount: degrees });
  },
});
