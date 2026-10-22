import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'free-time',
  palette: 'meter',
  shape: 'holder',
  mouths: ['do'],
  // v3's "no clock" only turned off its catching up with lost time. We never catch up, so the blocks inside run as usual (07 §4.3).
  *run(ctx) {
    return yield* ctx.runMouth('do');
  },
});
