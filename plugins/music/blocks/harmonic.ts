import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { runMouthWith } from '../run-mouth-with';

export default defineBlock({
  name: 'harmonic',
  palette: 'tone',
  shape: 'holder',
  slots: {
    harmonic: { type: 'number', default: 1, rules: { min: 1, whole: true }, quickPicks: [1, 2, 3] },
  },
  mouths: ['do'],
  // Each pitch inside also plays its harmonic: harmonic 1 is twice its hertz, harmonic 2 three times.
  *run(ctx, { harmonic }) {
    const harmonics = [...ctx.memory(musicMemory).harmonics, harmonic];
    return yield* runMouthWith(ctx, 'harmonics', harmonics);
  },
});
