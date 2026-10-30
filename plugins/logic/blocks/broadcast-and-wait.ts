import { defineBlock } from '@rbs/plugin-api';
import { broadcast, BROADCAST_NAME_SLOT } from '../broadcasts';

export default defineBlock({
  name: 'broadcast-and-wait',
  palette: 'action',
  shape: 'command',
  slots: { name: BROADCAST_NAME_SLOT },
  *run(ctx, { name }) {
    const receivers = broadcast(ctx, name);
    if (receivers.length === 0) return;
    yield* ctx.waitForThreads(receivers);
  },
});
