import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';

export default defineBlock({
  name: 'set-octave',
  palette: 'pitch',
  shape: 'command',
  slots: {
    octaves: { type: 'number', default: 0, rules: { whole: true }, quickPicks: [-2, -1, 0, 1, 2] },
  },
  // v3's `register`: every pitch from here on plays this many octaves higher (lower below 0); 0 puts them back.
  run(ctx, { octaves }) {
    ctx.memory(musicMemory).octaveShift = octaves;
  },
});
