import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'backward',
  palette: 'rhythm',
  shape: 'holder',
  mouths: ['do'],
  // Runs the blocks inside from the bottom up, in retrograde.
  *run(ctx) {
    return yield* ctx.runMouth('do', { reverse: true });
  },
});
