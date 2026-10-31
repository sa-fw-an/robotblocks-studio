import { defineBlock } from '@rbs/plugin-api';
import { sendPassStarted } from '../pass-started';
import { BREAK } from '../signals';

export default defineBlock({
  name: 'repeat',
  palette: 'flow',
  shape: 'holder',
  slots: {
    times: {
      type: 'number',
      default: 4,
      rules: { min: 0, whole: true },
      quickPicks: [2, 4, 8, 16],
    },
  },
  mouths: ['do'],
  *run(ctx, { times }) {
    for (let pass = 1; pass <= times; pass++) {
      sendPassStarted(ctx, pass);
      const signal = yield* ctx.runMouth('do');
      if (signal === BREAK) return;
      if (signal !== undefined) return signal;
    }
  },
});
