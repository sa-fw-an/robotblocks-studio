import { defineBlock, subtractFractions } from '@rbs/plugin-api';
import { TWO_FRACTIONS } from '../slot-pairs';

export default defineBlock({
  name: 'minus',
  palette: 'number',
  shape: 'value',
  gives: 'number',
  slots: TWO_FRACTIONS,
  run: (_ctx, { left, right }) => subtractFractions(left, right),
});
