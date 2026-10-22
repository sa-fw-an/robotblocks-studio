import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { runMouthWith } from '../run-mouth-with';

export default defineBlock({
  name: 'scalar-transpose',
  palette: 'pitch',
  shape: 'holder',
  slots: {
    steps: { type: 'number', default: 1, rules: { whole: true }, quickPicks: [-7, -1, 1, 2, 7] },
  },
  mouths: ['do'],
  // Moves each pitch inside along the key's scale: 1 step makes sol into la.
  *run(ctx, { steps }) {
    const scalarTransposition = ctx.memory(musicMemory).scalarTransposition + steps;
    return yield* runMouthWith(ctx, 'scalarTransposition', scalarTransposition);
  },
});
