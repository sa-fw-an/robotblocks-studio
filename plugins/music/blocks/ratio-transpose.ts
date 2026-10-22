import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { runMouthWith } from '../run-mouth-with';

export default defineBlock({
  name: 'ratio-transpose',
  palette: 'pitch',
  shape: 'holder',
  slots: {
    ratio: { type: 'number', default: 1.5, rules: { more: 0 }, quickPicks: [0.5, 1.25, 1.5, 2] },
  },
  mouths: ['do'],
  // Multiplies the hertz of each pitch inside: 3/2 plays a pure fifth higher, 2 an octave.
  *run(ctx, { ratio }) {
    return yield* runMouthWith(ctx, 'ratio', ctx.memory(musicMemory).ratio * ratio);
  },
});
