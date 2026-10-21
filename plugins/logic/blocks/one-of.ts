import { defineBlock } from '@rbs/plugin-api';
import { TWO_ANYTHINGS } from '../slot-pairs';

const HALF_OF_THE_TIME = 1 / 2;

export default defineBlock({
  name: 'one-of',
  palette: 'number',
  shape: 'value',
  gives: 'anything',
  slots: TWO_ANYTHINGS,
  run: (ctx, { left, right }) => (ctx.random() < HALF_OF_THE_TIME ? left : right),
});
