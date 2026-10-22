import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { runMouthWith } from '../run-mouth-with';

export default defineBlock({
  name: 'skip-notes',
  palette: 'rhythm',
  shape: 'holder',
  slots: {
    every: { type: 'number', default: 2, rules: { min: 1, whole: true }, quickPicks: [2, 3, 4] },
  },
  mouths: ['do'],
  // As in v3: after each note that sounds, the next `every` notes are quiet but keep their time. Inner ones add up.
  *run(ctx, { every }) {
    const factor = (ctx.memory(musicMemory).skip?.factor ?? 1) + every;
    return yield* runMouthWith(ctx, 'skip', { factor, count: 0 });
  },
});
