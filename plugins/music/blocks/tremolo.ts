import { defineBlock } from '@rbs/plugin-api';
import { rateSlot, strengthSlot } from '../effect-slots';
import { runMouthWithEffect } from '../run-mouth-with';

export default defineBlock({
  name: 'tremolo',
  palette: 'tone',
  shape: 'holder',
  slots: { rate: rateSlot(10), depth: strengthSlot(50) },
  mouths: ['do'],
  // The notes inside pulse louder and quieter, `rate` times a second.
  *run(ctx, { rate, depth }) {
    return yield* runMouthWithEffect(ctx, { kind: 'tremolo', rateHz: rate, depth });
  },
});
