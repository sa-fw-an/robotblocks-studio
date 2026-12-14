import { defineBlock } from '@rbs/plugin-api';
import { findMember, THREAD_NAME_SLOTS } from '../members';

export default defineBlock({
  name: 'stop-thread',
  palette: 'ensemble',
  shape: 'command',
  slots: THREAD_NAME_SLOTS,
  // Also stops threads whose home is that stack, like a click's, as they run as that turtle.
  run(ctx, { name }) {
    const { stack } = findMember(ctx, name);
    for (const thread of ctx.listThreads()) {
      if (thread.stack === stack || thread.home === stack) ctx.stopThread(thread.id);
    }
  },
});
