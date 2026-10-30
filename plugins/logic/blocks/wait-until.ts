import { defineBlock } from '@rbs/plugin-api';
import { FRAME_SECONDS } from '../paced-pass';

export default defineBlock({
  name: 'wait-until',
  palette: 'flow',
  shape: 'command',
  slots: { test: { type: 'yes-no', default: false, lazy: true } },
  *run(ctx) {
    // The test is a lazy slot that may pause, so it is checked in a loop, not with waitUntilTrue (06 §7.3).
    while (!(yield* ctx.value('test'))) {
      yield* ctx.wait(FRAME_SECONDS);
    }
  },
});
