import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'doubly',
  palette: 'intervals',
  shape: 'value',
  gives: 'number',
  slots: { interval: { type: 'number', default: 2 } },
  // Doubles an interval's size, as in v3: plug it into `scalar-interval` to go twice as far.
  run: (_ctx, { interval }) => interval * 2,
});
