import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'time',
  palette: 'sensors',
  shape: 'value',
  gives: 'number',
  // The thread's run time, not the wall clock, so the same run always gives the same times (06 §10).
  run(ctx) {
    return ctx.now();
  },
});
