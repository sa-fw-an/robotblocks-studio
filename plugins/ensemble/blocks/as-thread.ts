import { defineBlock } from '@rbs/plugin-api';
import { findMember, THREAD_NAME_SLOTS, turtleServiceOf } from '../members';

export default defineBlock({
  name: 'as-thread',
  palette: 'ensemble',
  shape: 'holder',
  mouths: ['do'],
  slots: THREAD_NAME_SLOTS,
  // The named turtle runs the blocks inside, then this thread drives its own turtle again (v3's set turtle).
  *run(ctx, { name }) {
    const turtles = turtleServiceOf(ctx);
    const before = turtles.drive(ctx, findMember(ctx, name).stack);
    const signal = yield* ctx.runMouth('do');
    turtles.drive(ctx, before);
    return signal;
  },
});
