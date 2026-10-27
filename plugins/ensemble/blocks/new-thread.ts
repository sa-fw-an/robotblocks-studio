import { defineBlock } from '@rbs/plugin-api';
import { listMembers, THREAD_NAME_SLOTS } from '../members';
import { addStartStack } from '../new-stack';

export default defineBlock({
  name: 'new-thread',
  palette: 'ensemble',
  shape: 'command',
  slots: THREAD_NAME_SLOTS,
  // Like v3's new turtle: a new start stack with this name starts at once. If the name is taken,
  // it broadcasts the name instead, so a "when I receive" with that name runs.
  run(ctx, { name }) {
    if (listMembers(ctx).some((member) => member.name === name)) {
      ctx.trigger('logic.broadcast', { name });
      return;
    }
    ctx.startThread(addStartStack(ctx, name));
  },
});
