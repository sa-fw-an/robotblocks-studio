import { compareFractions, defineBlock } from '@rbs/plugin-api';
import { noteValueSlot } from '../block-slots';
import { noteValueOrFail } from '../note-value';
import { runMouthWith } from '../run-mouth-with';

export default defineBlock({
  name: 'swing',
  palette: 'rhythm',
  shape: 'holder',
  slots: { amount: noteValueSlot('1/24'), value: noteValueSlot('1/8') },
  mouths: ['do'],
  // In each pair of notes of `value`, the first is longer by `amount` and the second shorter, so the pair keeps its length.
  *run(ctx, { amount, value }) {
    const swing = { amount: noteValueOrFail(ctx, amount), value: noteValueOrFail(ctx, value) };
    if (compareFractions(swing.amount, swing.value) >= 0) return ctx.fail('swingTooLong');
    return yield* runMouthWith(ctx, 'swing', { ...swing, isSecond: false });
  },
});
