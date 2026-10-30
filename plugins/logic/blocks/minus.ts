import { defineBlock } from '@rbs/plugin-api';
import { subtractNumbers } from '../number-maths';
import { TWO_FRACTIONS } from '../slot-pairs';

export default defineBlock({
  name: 'minus',
  palette: 'number',
  shape: 'value',
  gives: 'number',
  slots: TWO_FRACTIONS,
  run: (_ctx, { left, right }) => subtractNumbers(left, right),
});
