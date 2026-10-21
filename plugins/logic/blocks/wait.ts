import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'wait',
  palette: 'extras',
  shape: 'command',
  slots: { seconds: { type: 'number', default: 1, rules: { min: 0 }, quickPicks: [0.5, 1, 2] } },
  *run(ctx, { seconds }) {
    yield* ctx.wait(seconds);
  },
});
