import { defineBlock } from '@rbs/plugin-api';
import { findMember, THREAD_NAME_SLOTS, turtleServiceOf } from '../members';

export default defineBlock({
  name: 'set-thread-xy',
  palette: 'ensemble',
  shape: 'command',
  slots: {
    ...THREAD_NAME_SLOTS,
    x: { type: 'number', default: 0 },
    y: { type: 'number', default: 0 },
  },
  run(ctx, { name, x, y }) {
    turtleServiceOf(ctx).moveTo(ctx, findMember(ctx, name).stack, x, y);
  },
});
