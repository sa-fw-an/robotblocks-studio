import { defineBlock } from '@rbs/plugin-api';
import { runPacedPass } from '../paced-pass';
import { BREAK } from '../signals';

export default defineBlock({
  name: 'until',
  palette: 'flow',
  shape: 'holder',
  slots: { test: { type: 'yes-no', default: false, lazy: true } },
  mouths: ['do'],
  *run(ctx) {
    while (!(yield* ctx.value('test'))) {
      const signal = yield* runPacedPass(ctx);
      if (signal === BREAK) return;
      if (signal !== undefined) return signal;
    }
  },
});
