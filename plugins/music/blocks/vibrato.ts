import { defineBlock } from '@rbs/plugin-api';
import { noteValueSlot } from '../block-slots';
import { noteValueOrFail } from '../note-value';
import { runMouthWith } from '../run-mouth-with';

export default defineBlock({
  name: 'vibrato',
  palette: 'tone',
  shape: 'holder',
  slots: {
    intensity: {
      type: 'number',
      default: 5,
      rules: { min: 0, max: 100 },
      quickPicks: [1, 5, 10, 20],
      whenBroken: 'fix',
    },
    rate: noteValueSlot('1/16'),
  },
  mouths: ['do'],
  // The pitch wobbles once every `rate` note value, so the wobble keeps time with the tempo.
  *run(ctx, { intensity, rate }) {
    const vibrato = { intensity, rate: noteValueOrFail(ctx, rate) };
    return yield* runMouthWith(ctx, 'vibrato', vibrato);
  },
});
