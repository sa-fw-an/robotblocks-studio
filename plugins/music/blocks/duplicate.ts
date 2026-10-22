import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { runMouthWith } from '../run-mouth-with';

export default defineBlock({
  name: 'duplicate',
  palette: 'rhythm',
  shape: 'holder',
  slots: {
    times: { type: 'number', default: 2, rules: { min: 1, whole: true }, quickPicks: [2, 3, 4] },
  },
  mouths: ['do'],
  // Each note inside plays this many times in a row: sol, re becomes sol, sol, re, re, as in v3.
  *run(ctx, { times }) {
    return yield* runMouthWith(ctx, 'copies', ctx.memory(musicMemory).copies * times);
  },
});
