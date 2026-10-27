import { defineBlock } from '@rbs/plugin-api';
import { heapOf } from '../heaps';

export default defineBlock({
  name: 'pop',
  palette: 'heap',
  shape: 'value',
  gives: 'anything',
  // An empty heap gives 0, like v3: many v3 lessons rely on it (11 §9).
  run: (ctx) => heapOf(ctx).pop() ?? 0,
});
