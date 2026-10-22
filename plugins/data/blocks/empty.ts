import { defineBlock } from '@rbs/plugin-api';
import { heapOf } from '../heaps';

export default defineBlock({
  name: 'empty',
  palette: 'heap',
  shape: 'command',
  run(ctx) {
    heapOf(ctx).length = 0;
  },
});
