import { defineBlock, makeFraction, multiplyFractions } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { runMouthWith } from '../run-mouth-with';

export default defineBlock({
  name: 'dot',
  palette: 'rhythm',
  shape: 'holder',
  slots: { dots: { type: 'number', default: 1, rules: { min: 0, max: 4, whole: true } } },
  mouths: ['do'],
  // One dot adds half the note again, two add a half and a quarter: 3/2, then 7/4 of the length.
  *run(ctx, { dots }) {
    const thread = ctx.memory(musicMemory);
    const dotFactor = makeFraction(2 ** (dots + 1) - 1, 2 ** dots);
    return yield* runMouthWith(
      ctx,
      'lengthFactor',
      multiplyFractions(thread.lengthFactor, dotFactor),
    );
  },
});
