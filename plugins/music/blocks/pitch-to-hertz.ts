import { defineBlock } from '@rbs/plugin-api';
import { PITCH_SLOT } from '../block-slots';
import { semitoneOfSlot, tuningForBlock } from '../pitch-for-blocks';
import { readPitch } from '../pitch-value';
import { tunedHertz } from '../temperaments';

export default defineBlock({
  name: 'pitch-to-hertz',
  palette: 'pitch',
  shape: 'value',
  gives: 'number',
  slots: { pitch: PITCH_SLOT },
  // The hertz the pitch plays at in this thread's temperament and A4 tuning.
  run(ctx, { pitch }) {
    const read = readPitch(pitch);
    if (typeof read === 'number') return read;
    const tuning = tuningForBlock(ctx);
    return tunedHertz(semitoneOfSlot(ctx, pitch, tuning), tuning.temperament, tuning.a4);
  },
});
