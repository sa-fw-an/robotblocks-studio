import { defineBlock } from '@rbs/plugin-api';
import { multiplyNumbers } from '../number-maths';
import { TWO_FRACTIONS } from '../slot-pairs';

export default defineBlock({
  name: 'times',
  palette: 'number',
  shape: 'value',
  gives: 'number',
  slots: TWO_FRACTIONS,
  run: (_ctx, { left, right }) => multiplyNumbers(left, right),
});
