import { defineBlock } from '@rbs/plugin-api';
import { TWO_ANYTHINGS } from '../slot-pairs';

export default defineBlock({
  name: 'one-of',
  palette: 'number',
  shape: 'value',
  gives: 'anything',
  slots: TWO_ANYTHINGS,
  run: (ctx, { left, right }) => (ctx.random() < 0.5 ? left : right),
});
