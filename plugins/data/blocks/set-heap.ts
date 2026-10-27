import { defineBlock } from '@rbs/plugin-api';
import { replaceHeap } from '../heaps';
import { readHeapText } from '../json-text';

export default defineBlock({
  name: 'set-heap',
  palette: 'heap',
  shape: 'command',
  // JSON text of a list, like the `heap` block gives (v3's set heap).
  slots: { heap: { type: 'anything', default: '[1, 2, 3]' } },
  run(ctx, { heap }) {
    replaceHeap(ctx, readHeapText(ctx, heap));
  },
});
