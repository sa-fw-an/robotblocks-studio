import { defineBlock } from '@rbs/plugin-api';
import { BROADCAST_NAME_SLOT, BROADCAST_TRIGGER } from '../broadcasts';

export default defineBlock({
  name: 'broadcast',
  palette: 'action',
  shape: 'command',
  slots: { name: BROADCAST_NAME_SLOT },
  run(ctx, { name }) {
    ctx.trigger(BROADCAST_TRIGGER, { name });
  },
});
