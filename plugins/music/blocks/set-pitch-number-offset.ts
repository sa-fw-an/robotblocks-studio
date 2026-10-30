import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { pitchOfSlot, tuningForBlock } from '../pitch-for-blocks';
import { letterPitch } from '../tuned-hertz';

export default defineBlock({
  name: 'set-pitch-number-offset',
  palette: 'pitch',
  shape: 'command',
  slots: { pitch: { type: 'music.pitch', default: { name: 'C', octave: 4 } } },
  // From here on, pitch number 0 is this pitch instead of C4.
  // Kept as its letter name, so in `equal-19` D♯4 stays its own step, not E♭4's.
  run(ctx, { pitch }) {
    const tuning = tuningForBlock(ctx);
    ctx.memory(musicMemory).pitchNumberZero = letterPitch(pitchOfSlot(ctx, pitch, tuning), tuning);
  },
});
