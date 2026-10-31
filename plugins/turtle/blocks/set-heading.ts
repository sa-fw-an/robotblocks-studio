import { defineBlock } from '@rbs/plugin-api';
import { sendMoved } from '../moved-message';
import { angleSlot } from '../slots';
import { turnTo } from '../moving';

export default defineBlock({
  name: 'set-heading',
  palette: 'graphics',
  shape: 'command',
  slots: { degrees: angleSlot(0) },
  run(ctx, { degrees }) {
    turnTo(ctx, degrees);
    sendMoved(ctx, { kind: 'setHeading', heading: degrees });
  },
});
