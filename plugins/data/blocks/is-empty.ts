import { defineBlock } from '@rbs/plugin-api';
import { heapOf } from '../heaps';

export default defineBlock({
  name: 'is-empty',
  palette: 'heap',
  shape: 'yes-no',
  run: (ctx) => heapOf(ctx).length === 0,
});
