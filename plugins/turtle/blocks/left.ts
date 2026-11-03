import { defineBlock } from '@rbs/plugin-api';
import { poseOf, sendMoved } from '../moved-message';
import { angleSlot } from '../slots';
import { turnTo } from '../moving';
import { findTurtle } from '../turtles';

export default defineBlock({
  name: 'left',
  palette: 'graphics',
  shape: 'command',
  // Draws a hexagon, turning the other way.
  example: {
    name: 'logic.repeat',
    slots: { times: 6 },
    inside: {
      do: [
        { name: 'turtle.forward', slots: { steps: 50 } },
        { name: 'turtle.left', slots: { degrees: 60 } },
      ],
    },
  },
  slots: { degrees: angleSlot(90) },
  run(ctx, { degrees }) {
    const from = poseOf(findTurtle(ctx));
    turnTo(ctx, from.heading - degrees);
    sendMoved(ctx, from, { kind: 'left', amount: degrees });
  },
});
