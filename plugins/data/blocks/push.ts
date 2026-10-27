import { defineBlock } from '@rbs/plugin-api';
import { heapOf } from '../heaps';

export default defineBlock({
  name: 'push',
  palette: 'heap',
  shape: 'command',
  slots: { value: { type: 'anything', default: 1 } },
  run(ctx, { value }) {
    heapOf(ctx).push(value);
  },
});
