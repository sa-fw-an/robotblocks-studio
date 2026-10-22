import { defineBlock } from '@rbs/plugin-api';
import { runMouthWith } from '../run-mouth-with';

export default defineBlock({
  name: 'skip-notes',
  palette: 'rhythm',
  shape: 'holder',
  slots: {
    every: { type: 'number', default: 2, rules: { min: 1, whole: true }, quickPicks: [2, 3, 4] },
  },
  mouths: ['do'],
  // Of every few notes inside, only the first sounds. The others are quiet but keep their time, as in v3.
  *run(ctx, { every }) {
    return yield* runMouthWith(ctx, 'skip', { every, count: 0 });
  },
});
