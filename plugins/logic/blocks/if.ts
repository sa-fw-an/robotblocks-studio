import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'if',
  palette: 'flow',
  shape: 'holder',
  // Prints high only when the dice throws 4, 5 or 6.
  example: {
    name: 'logic.if',
    plugged: {
      test: {
        name: 'logic.more',
        slots: { right: 3 },
        plugged: { left: { name: 'logic.random', slots: { to: 6 } } },
      },
    },
    inside: { do: [{ name: 'logic.print', slots: { value: 'high' } }] },
  },
  slots: { test: { type: 'yes-no', default: false } },
  mouths: ['do'],
  *run(ctx, { test }) {
    if (!test) return;
    return yield* ctx.runMouth('do');
  },
});
