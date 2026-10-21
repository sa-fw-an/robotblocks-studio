import { defineBlock } from '@rbs/plugin-api';
import { BROADCAST_NAME_SLOT, BROADCAST_TRIGGER } from '../broadcasts';

export default defineBlock({
  name: 'broadcast-and-wait',
  palette: 'action',
  shape: 'command',
  slots: { name: BROADCAST_NAME_SLOT },
  *run(ctx, { name }) {
    const receivers = ctx.trigger(BROADCAST_TRIGGER, { name });
    if (receivers.length === 0) return;
    yield* ctx.waitForThreads(receivers);
  },
});
