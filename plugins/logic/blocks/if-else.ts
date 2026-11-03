import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'if-else',
  palette: 'flow',
  shape: 'holder',
  // Prints high for 4, 5 or 6, and low for 1, 2 or 3.
  example: {
    name: 'logic.if-else',
    plugged: {
      test: {
        name: 'logic.more',
        slots: { right: 3 },
        plugged: { left: { name: 'logic.random', slots: { to: 6 } } },
      },
    },
    inside: {
      then: [{ name: 'logic.print', slots: { value: 'high' } }],
      else: [{ name: 'logic.print', slots: { value: 'low' } }],
    },
  },
  slots: { test: { type: 'yes-no', default: false } },
  mouths: ['then', 'else'],
  *run(ctx, { test }) {
    return yield* ctx.runMouth(test ? 'then' : 'else');
  },
});
