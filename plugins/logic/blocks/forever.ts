import { defineBlock } from '@rbs/plugin-api';
import { runPacedPass } from '../paced-pass';
import { BREAK } from '../signals';

export default defineBlock({
  name: 'forever',
  palette: 'flow',
  shape: 'end',
  mouths: ['do'],
  *run(ctx) {
    for (;;) {
      const signal = yield* runPacedPass(ctx);
      if (signal === BREAK) return;
      if (signal !== undefined) return signal;
    }
  },
});
