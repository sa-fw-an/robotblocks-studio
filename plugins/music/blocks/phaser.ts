import { defineBlock } from '@rbs/plugin-api';
import { rateSlot } from '../effect-slots';
import { runMouthWithEffect } from '../run-mouth-with';

export default defineBlock({
  name: 'phaser',
  palette: 'tone',
  shape: 'holder',
  slots: {
    rate: rateSlot(0.5),
    octaves: { type: 'number', default: 3, rules: { more: 0 }, quickPicks: [1, 2, 3, 5] },
    base: { type: 'number', default: 392, rules: { more: 0 }, quickPicks: [220, 392, 440] },
  },
  mouths: ['do'],
  // The notes inside get a sweeping sound, from the base hertz up this many octaves.
  *run(ctx, { rate, octaves, base }) {
    return yield* runMouthWithEffect(ctx, { kind: 'phaser', rateHz: rate, octaves, baseHz: base });
  },
});
