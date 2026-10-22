import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { runMouthWith } from '../run-mouth-with';

export default defineBlock({
  name: 'transpose',
  palette: 'pitch',
  shape: 'holder',
  slots: {
    semitones: {
      type: 'number',
      default: 1,
      rules: { whole: true },
      quickPicks: [-12, -1, 1, 2, 12],
    },
  },
  mouths: ['do'],
  // Moves each pitch inside by semitones, spelled to suit the key: 2 makes sol into la.
  *run(ctx, { semitones }) {
    const transposition = ctx.memory(musicMemory).transposition + semitones;
    return yield* runMouthWith(ctx, 'transposition', transposition);
  },
});
