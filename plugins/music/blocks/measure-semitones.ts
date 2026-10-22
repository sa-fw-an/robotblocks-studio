import { defineBlock } from '@rbs/plugin-api';
import { MEASURE_SLOTS } from '../block-slots';
import { semitoneOfSlot, tuningForBlock } from '../pitch-for-blocks';

export default defineBlock({
  name: 'measure-semitones',
  palette: 'intervals',
  shape: 'value',
  gives: 'number',
  slots: MEASURE_SLOTS,
  // Semitones from the first pitch up to the second, less than 0 going down: sol 4 to do 5 is 5.
  run(ctx, { from, to }) {
    const tuning = tuningForBlock(ctx);
    return semitoneOfSlot(ctx, to, tuning) - semitoneOfSlot(ctx, from, tuning);
  },
});
