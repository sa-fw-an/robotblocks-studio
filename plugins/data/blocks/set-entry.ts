import { defineBlock } from '@rbs/plugin-api';
import { fillTo, heapOf, heapPlace } from '../heaps';

export default defineBlock({
  name: 'set-entry',
  palette: 'heap',
  shape: 'command',
  slots: {
    index: { type: 'number', default: 1 },
    value: { type: 'anything', default: 100 },
  },
  run(ctx, { index, value }) {
    const heap = heapOf(ctx);
    const place = heapPlace(heap, index);
    fillTo(heap, place);
    heap[place - 1] = value;
  },
});
