import { defineBlock } from '@rbs/plugin-api';
import { rateSlot, strengthSlot } from '../effect-slots';
import { runMouthWithEffect } from '../run-mouth-with';

export default defineBlock({
  name: 'chorus',
  palette: 'tone',
  shape: 'holder',
  slots: {
    rate: rateSlot(1.5),
    delay: { type: 'number', default: 3.5, rules: { min: 0 }, quickPicks: [2, 3.5, 5] },
    depth: strengthSlot(70),
  },
  mouths: ['do'],
  // The notes inside sound like several instruments playing together. The delay is in milliseconds.
  *run(ctx, { rate, delay, depth }) {
    return yield* runMouthWithEffect(ctx, { kind: 'chorus', rateHz: rate, delayMs: delay, depth });
  },
});
