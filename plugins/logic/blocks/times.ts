import { defineBlock, multiplyFractions } from '@rbs/plugin-api';
import { TWO_FRACTIONS } from '../slot-pairs';

export default defineBlock({
  name: 'times',
  palette: 'number',
  shape: 'value',
  gives: 'number',
  slots: TWO_FRACTIONS,
  run: (_ctx, { left, right }) => multiplyFractions(left, right),
});
