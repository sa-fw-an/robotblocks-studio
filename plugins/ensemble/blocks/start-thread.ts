import { defineBlock } from '@rbs/plugin-api';
import { findMember, THREAD_NAME_SLOTS } from '../members';

export default defineBlock({
  name: 'start-thread',
  palette: 'ensemble',
  shape: 'command',
  slots: THREAD_NAME_SLOTS,
  run(ctx, { name }) {
    const { stack } = findMember(ctx, name);
    const isRunning = ctx.listThreads().some((thread) => thread.stack === stack);
    if (isRunning) return ctx.fail('threadRunning', { name });
    ctx.startThread(stack);
  },
});
