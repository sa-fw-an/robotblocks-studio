import { defineBlock } from '@rbs/plugin-api';
import { checkAnswer, subtractNumbers } from '../number-maths';
import { TWO_FRACTIONS } from '../slot-pairs';

export default defineBlock({
  name: 'minus',
  palette: 'number',
  shape: 'value',
  gives: 'number',
  slots: TWO_FRACTIONS,
  run: (ctx, { left, right }) => checkAnswer(ctx, subtractNumbers(left, right)),
});
