import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'if',
  palette: 'flow',
  shape: 'holder',
  slots: { test: { type: 'yes-no', default: false } },
  mouths: ['do'],
  *run(ctx, { test }) {
    if (!test) return;
    return yield* ctx.runMouth('do');
  },
});
