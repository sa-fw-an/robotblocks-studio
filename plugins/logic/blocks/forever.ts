import { defineBlock } from '@rbs/plugin-api';
import { BREAK } from '../signals';

export default defineBlock({
  name: 'forever',
  palette: 'flow',
  shape: 'end',
  mouths: ['do'],
  *run(ctx) {
    for (;;) {
      const signal = yield* ctx.runMouth('do');
      if (signal === BREAK) return;
      if (signal !== undefined) return signal;
    }
  },
});
