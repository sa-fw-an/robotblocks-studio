import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'free-time',
  palette: 'meter',
  shape: 'holder',
  mouths: ['do'],
  // Lost time is never caught up, so the blocks inside run as usual (07 §4.3).
  *run(ctx) {
    return yield* ctx.runMouth('do');
  },
});
