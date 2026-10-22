import { defineBlock } from '@rbs/plugin-api';
import { strengthSlot } from '../effect-slots';
import { runMouthWithEffect } from '../run-mouth-with';

export default defineBlock({
  name: 'distortion',
  palette: 'tone',
  shape: 'holder',
  slots: { amount: strengthSlot(40) },
  mouths: ['do'],
  // The notes inside sound rough and fuzzy, more so for a bigger amount.
  *run(ctx, { amount }) {
    return yield* runMouthWithEffect(ctx, { kind: 'distortion', amount });
  },
});
