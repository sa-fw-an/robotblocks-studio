import { defineBlock } from '@rbs/plugin-api';
import { TWO_WHOLE_NUMBERS } from '../slot-pairs';
import { areWhole, greatestCommonDivisor } from '../whole-numbers';

export default defineBlock({
  name: 'gcd',
  palette: 'number',
  shape: 'value',
  gives: 'number',
  slots: TWO_WHOLE_NUMBERS,
  run(ctx, { left, right }) {
    if (!areWhole(left, right)) return ctx.fail('notWhole', { left, right });
    return greatestCommonDivisor(left, right);
  },
});
