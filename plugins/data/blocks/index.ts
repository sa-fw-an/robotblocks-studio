import { defineBlock } from '@rbs/plugin-api';
import { heapOf, readHeapEntry } from '../heaps';

export default defineBlock({
  name: 'index',
  palette: 'heap',
  shape: 'value',
  gives: 'anything',
  // -1 is the last entry, as in v3.
  slots: { index: { type: 'number', default: 1 } },
  run: (ctx, { index }) => readHeapEntry(heapOf(ctx), index),
});
