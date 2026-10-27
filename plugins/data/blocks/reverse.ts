import { defineBlock } from '@rbs/plugin-api';
import { heapOf } from '../heaps';

export default defineBlock({
  name: 'reverse',
  palette: 'heap',
  shape: 'command',
  run(ctx) {
    heapOf(ctx).reverse();
  },
});
