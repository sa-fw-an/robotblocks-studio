import { defineBlock } from '@rbs/plugin-api';
import { poseOf, sendMoved } from '../moved-message';
import { angleSlot } from '../slots';
import { turnTo } from '../moving';
import { findTurtle } from '../turtles';

export default defineBlock({
  name: 'set-heading',
  palette: 'graphics',
  shape: 'command',
  slots: { degrees: angleSlot(0) },
  run(ctx, { degrees }) {
    const from = poseOf(findTurtle(ctx));
    turnTo(ctx, degrees);
    sendMoved(ctx, from, { kind: 'setHeading', heading: degrees });
  },
});
