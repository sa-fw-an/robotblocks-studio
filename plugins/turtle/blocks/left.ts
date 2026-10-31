import { defineBlock } from '@rbs/plugin-api';
import { sendMoved } from '../moved-message';
import { angleSlot } from '../slots';
import { turnTo } from '../moving';
import { findTurtle } from '../turtles';

export default defineBlock({
  name: 'left',
  palette: 'graphics',
  shape: 'command',
  slots: { degrees: angleSlot(90) },
  run(ctx, { degrees }) {
    turnTo(ctx, findTurtle(ctx).heading - degrees);
    sendMoved(ctx, { kind: 'left', amount: degrees });
  },
});
