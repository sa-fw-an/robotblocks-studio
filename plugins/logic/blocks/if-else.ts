import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'if-else',
  palette: 'flow',
  shape: 'holder',
  slots: { test: { type: 'yes-no', default: false } },
  mouths: ['then', 'else'],
  *run(ctx, { test }) {
    return yield* ctx.runMouth(test ? 'then' : 'else');
  },
});
