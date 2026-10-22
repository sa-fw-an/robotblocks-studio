import { defineBlock } from '@rbs/plugin-api';
import { runMouthWith } from '../run-mouth-with';

export default defineBlock({
  name: 'harmonic',
  palette: 'tone',
  shape: 'holder',
  slots: {
    harmonic: { type: 'number', default: 1, rules: { min: 0, whole: true }, quickPicks: [1, 2, 3] },
  },
  mouths: ['do'],
  // Each pitch inside plays as its nth harmonic instead (v3 harmonic2): 1 is twice its hertz, 2 three times.
  *run(ctx, { harmonic }) {
    return yield* runMouthWith(ctx, 'harmonic', harmonic);
  },
});
