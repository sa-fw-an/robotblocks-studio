import { defineBlock } from '@rbs/plugin-api';
import { TWO_WHOLE_NUMBERS } from '../slot-pairs';
import { areWhole, greatestCommonDivisor } from '../whole-numbers';

export default defineBlock({
  name: 'lcm',
  palette: 'number',
  shape: 'value',
  // Prints 12: two rhythms of 4 and 6 beats line up again after 12 beats.
  example: {
    name: 'logic.print',
    plugged: { value: { name: 'logic.lcm', slots: { left: 4, right: 6 } } },
  },
  gives: 'number',
  slots: TWO_WHOLE_NUMBERS,
  run(ctx, { left, right }) {
    if (!areWhole(left, right)) return ctx.fail('notWhole', { left, right });
    if (left === 0 || right === 0) return 0;
    return Math.abs((left / greatestCommonDivisor(left, right)) * right);
  },
});
