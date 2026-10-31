import { defineBlock } from '@rbs/plugin-api';
import { poseOf, sendMoved } from '../moved-message';
import { angleSlot } from '../slots';
import { turnTo } from '../moving';
import { findTurtle } from '../turtles';

export default defineBlock({
  name: 'right',
  palette: 'graphics',
  shape: 'command',
  slots: { degrees: angleSlot(90) },
  run(ctx, { degrees }) {
    const from = poseOf(findTurtle(ctx));
    turnTo(ctx, from.heading + degrees);
    sendMoved(ctx, from, { kind: 'right', amount: degrees });
  },
});
