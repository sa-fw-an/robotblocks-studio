import { defineBlock, divideFractions } from '@rbs/plugin-api';
import { TWO_FRACTIONS } from '../slot-pairs';

export default defineBlock({
  name: 'divide',
  palette: 'number',
  shape: 'value',
  gives: 'number',
  slots: TWO_FRACTIONS,
  run(ctx, { left, right }) {
    if (right.top === 0) return ctx.fail('divideByZero');
    return divideFractions(left, right);
  },
});
