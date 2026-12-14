import { defineBlock } from '@rbs/plugin-api';
import { checkAnswer, multiplyNumbers } from '../number-maths';
import { TWO_FRACTIONS } from '../slot-pairs';

export default defineBlock({
  name: 'times',
  palette: 'number',
  shape: 'value',
  gives: 'number',
  slots: TWO_FRACTIONS,
  run: (ctx, { left, right }) => checkAnswer(ctx, multiplyNumbers(left, right)),
});
