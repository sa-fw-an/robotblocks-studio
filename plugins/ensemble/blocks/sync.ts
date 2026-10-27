import { defineBlock } from '@rbs/plugin-api';
import { findMember, THREAD_NAME_SLOTS } from '../members';

export default defineBlock({
  name: 'sync',
  palette: 'ensemble',
  shape: 'command',
  slots: THREAD_NAME_SLOTS,
  // v3 sets this turtle's time to the named turtle's. Time never runs backwards here,
  // so this thread waits until it catches up, and a thread that is ahead carries on.
  *run(ctx, { name }) {
    const { stack } = findMember(ctx, name);
    const other = ctx.listThreads().find((thread) => thread.stack === stack);
    if (other !== undefined && other.time > ctx.now()) yield* ctx.waitUntil(other.time);
  },
});
