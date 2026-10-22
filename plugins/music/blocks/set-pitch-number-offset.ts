import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { semitoneOfSlot, tuningForBlock } from '../pitch-for-blocks';

export default defineBlock({
  name: 'set-pitch-number-offset',
  palette: 'pitch',
  shape: 'command',
  slots: { pitch: { type: 'music.pitch', default: { name: 'C', octave: 4 } } },
  // From here on, pitch number 0 is this pitch instead of C4.
  run(ctx, { pitch }) {
    ctx.memory(musicMemory).pitchNumberZero = semitoneOfSlot(ctx, pitch, tuningForBlock(ctx));
  },
});
