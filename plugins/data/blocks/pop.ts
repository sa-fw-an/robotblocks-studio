import { defineBlock } from '@rbs/plugin-api';
import { heapOf } from '../heaps';

export default defineBlock({
  name: 'pop',
  palette: 'heap',
  shape: 'value',
  gives: 'anything',
  run: (ctx) => heapOf(ctx).pop() ?? 0,
});
