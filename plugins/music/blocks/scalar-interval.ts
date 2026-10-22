import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { runMouthWith } from '../run-mouth-with';

export default defineBlock({
  name: 'scalar-interval',
  palette: 'intervals',
  shape: 'holder',
  slots: {
    steps: {
      type: 'number',
      default: 5,
      rules: { whole: true },
      quickPicks: [-4, -3, -2, 2, 3, 4, 5, 7],
    },
  },
  mouths: ['do'],
  // Each pitch inside also plays this many steps of the key's scale away: 4 steps up is a fifth.
  *run(ctx, { steps }) {
    const intervals = [...ctx.memory(musicMemory).intervals, steps];
    return yield* runMouthWith(ctx, 'intervals', intervals);
  },
});
