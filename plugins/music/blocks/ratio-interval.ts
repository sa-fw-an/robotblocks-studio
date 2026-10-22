import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { runMouthWith } from '../run-mouth-with';

export default defineBlock({
  name: 'ratio-interval',
  palette: 'intervals',
  shape: 'holder',
  slots: {
    ratio: { type: 'number', default: 1.5, rules: { more: 0 }, quickPicks: [1.25, 1.5, 2] },
  },
  mouths: ['do'],
  // Each pitch inside also plays at its hertz times this ratio: 3/2 adds a pure fifth.
  *run(ctx, { ratio }) {
    const ratioIntervals = [...ctx.memory(musicMemory).ratioIntervals, ratio];
    return yield* runMouthWith(ctx, 'ratioIntervals', ratioIntervals);
  },
});
