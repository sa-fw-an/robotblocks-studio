import { defineBlock } from '@rbs/plugin-api';
import { replaceHeap } from '../heaps';
import { readHeapText } from '../json-text';
import type { DataService } from '../services';

export default defineBlock({
  name: 'load-heap-from-web',
  palette: 'heap',
  shape: 'command',
  // A page on this app's site or the server's, answering with a list like [1, 2, 3].
  slots: { address: { type: 'text', default: '/heap.json', rules: { notEmpty: true } } },
  *run(ctx, { address }) {
    const trip = ctx.service<DataService>('data').readWebPage(address);
    yield* ctx.waitUntilTrue(() => trip.isDone);
    if (trip.failCode !== undefined) return ctx.fail(trip.failCode);
    if (trip.text !== undefined) replaceHeap(ctx, readHeapText(ctx, trip.text));
  },
});
