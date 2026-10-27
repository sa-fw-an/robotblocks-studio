import { defineBlock } from '@rbs/plugin-api';
import { heapOf } from '../heaps';

export default defineBlock({
  name: 'length',
  palette: 'heap',
  shape: 'value',
  gives: 'number',
  run: (ctx) => heapOf(ctx).length,
});
