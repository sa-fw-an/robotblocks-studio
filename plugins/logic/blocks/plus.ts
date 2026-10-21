import { addFractions, defineBlock } from '@rbs/plugin-api';
import { TWO_FRACTIONS } from '../slot-pairs';

export default defineBlock({
  name: 'plus',
  palette: 'number',
  shape: 'value',
  gives: 'number',
  slots: TWO_FRACTIONS,
  run: (_ctx, { left, right }) => addFractions(left, right),
});
