import { defineBlock } from '@rbs/plugin-api';
import { runTestedLoop } from '../paced-pass';

export default defineBlock({
  name: 'until',
  palette: 'flow',
  shape: 'holder',
  slots: { test: { type: 'yes-no', default: false, lazy: true } },
  mouths: ['do'],
  *run(ctx) {
    return yield* runTestedLoop(ctx, false);
  },
});
