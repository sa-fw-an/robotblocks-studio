import { defineBlock, makeFraction, multiplyFractions } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { runMouthWith } from '../run-mouth-with';

export default defineBlock({
  name: 'tuplet',
  palette: 'rhythm',
  shape: 'holder',
  slots: {
    notes: { type: 'number', default: 3, rules: { min: 1, whole: true }, quickPicks: [3, 5, 6, 7] },
    'in-time-of': {
      type: 'number',
      default: 2,
      rules: { min: 1, whole: true },
      quickPicks: [2, 3, 4],
    },
  },
  mouths: ['do'],
  // Fits `notes` notes in the time of `in-time-of`: 3 in the time of 2 multiplies each note value by 2/3 (07 §6.2).
  *run(ctx, { notes, 'in-time-of': inTimeOf }) {
    const thread = ctx.memory(musicMemory);
    const tupletFactor = makeFraction(inTimeOf, notes);
    return yield* runMouthWith(
      ctx,
      'lengthFactor',
      multiplyFractions(thread.lengthFactor, tupletFactor),
    );
  },
});
