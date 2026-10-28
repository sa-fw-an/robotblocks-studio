import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'duplicate',
  palette: 'rhythm',
  shape: 'holder',
  slots: {
    times: { type: 'number', default: 2, rules: { min: 1, whole: true }, quickPicks: [2, 3, 4] },
  },
  mouths: ['do'],
  // Each block inside runs this many times in a row, as v3 queues it: a repeat of A, B plays A, B, A, B twice.
  *run(ctx, { times }) {
    return yield* ctx.runMouth('do', { eachTimes: times });
  },
});
