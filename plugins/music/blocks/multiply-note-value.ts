import { defineBlock, multiplyFractions } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { lengthOrFail } from '../note-value';
import { runMouthWith } from '../run-mouth-with';

export default defineBlock({
  name: 'multiply-note-value',
  palette: 'rhythm',
  shape: 'holder',
  slots: {
    factor: {
      type: 'fraction',
      default: '1/2',
      rules: { more: 0 },
      quickPicks: ['1/2', 2, '1/3', 3],
    },
  },
  mouths: ['do'],
  // Every note value inside is multiplied exactly: a factor of 1/2 turns 1/4 notes into 1/8 notes.
  *run(ctx, { factor }) {
    const thread = ctx.memory(musicMemory);
    const lengthFactor = multiplyFractions(thread.lengthFactor, lengthOrFail(ctx, factor));
    return yield* runMouthWith(ctx, 'lengthFactor', lengthFactor);
  },
});
