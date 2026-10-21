import { defineBlock } from '@rbs/plugin-api';

// The test is a lazy slot that may pause, so it is checked in a loop, not with waitUntilTrue (06 §7.3).
const CHECK_EVERY_SECONDS = 1 / 60;

export default defineBlock({
  name: 'wait-until',
  palette: 'flow',
  shape: 'command',
  slots: { test: { type: 'yes-no', default: false, lazy: true } },
  *run(ctx) {
    while (!(yield* ctx.value('test'))) {
      yield* ctx.wait(CHECK_EVERY_SECONDS);
    }
  },
});
