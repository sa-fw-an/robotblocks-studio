import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';

export default defineBlock({
  name: 'set-pan',
  palette: 'volume',
  shape: 'command',
  slots: {
    pan: {
      type: 'number',
      default: 0,
      rules: { min: -100, max: 100 },
      quickPicks: [-100, -50, 0, 50, 100],
      whenBroken: 'fix',
    },
  },
  // From this turtle's next note on, its notes and drums sound from the left (-100) to the right (100).
  run(ctx, { pan }) {
    ctx.memory(musicMemory).pan = pan;
  },
});
