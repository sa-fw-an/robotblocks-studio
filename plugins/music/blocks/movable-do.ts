import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';

export default defineBlock({
  name: 'movable-do',
  palette: 'intervals',
  shape: 'command',
  slots: { on: { type: 'yes-no', default: true } },
  // On: `do` is the key's first note. Off: `do` is always C. Saved pitches never change (11 §9).
  run(ctx, { on }) {
    ctx.memory(musicMemory).movableDo = on;
  },
});
