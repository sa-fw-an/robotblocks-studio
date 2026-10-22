import { defineBlock } from '@rbs/plugin-api';
import { MEASURE_SLOTS } from '../block-slots';
import { semitoneOfSlot, tuningForBlock } from '../pitch-for-blocks';
import { scaleStepsBetween } from '../scales';

export default defineBlock({
  name: 'measure-scalar',
  palette: 'intervals',
  shape: 'value',
  gives: 'number',
  slots: MEASURE_SLOTS,
  // Steps of the key's scale from the first pitch up to the second: sol 4 to do 5 in C major is 3.
  run(ctx, { from, to }) {
    const tuning = tuningForBlock(ctx);
    const fromSemitone = semitoneOfSlot(ctx, from, tuning);
    return scaleStepsBetween(fromSemitone, semitoneOfSlot(ctx, to, tuning), tuning.scale);
  },
});
