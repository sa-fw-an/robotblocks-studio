import { defineBlock } from '@rbs/plugin-api';
import { checkAnswer, divideNumbers, toPlainNumber } from '../number-maths';
import { TWO_FRACTIONS } from '../slot-pairs';

export default defineBlock({
  name: 'divide',
  palette: 'number',
  shape: 'value',
  gives: 'number',
  slots: TWO_FRACTIONS,
  run(ctx, { left, right }) {
    if (toPlainNumber(right) === 0) return ctx.fail('divideByZero');
    return checkAnswer(ctx, divideNumbers(left, right));
  },
});
