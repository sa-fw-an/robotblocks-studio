import { defineBlock } from '@rbs/plugin-api';
import { heapOf } from '../heaps';
import { toJsonText } from '../json-text';
import type { DataService } from '../services';

export default defineBlock({
  name: 'save-heap-to-web',
  palette: 'heap',
  shape: 'command',
  slots: { address: { type: 'text', default: '/heap.json', rules: { notEmpty: true } } },
  *run(ctx, { address }) {
    const text = toJsonText(heapOf(ctx));
    const trip = ctx.service<DataService>('data').sendToWebPage(address, text);
    yield* ctx.waitUntilTrue(() => trip.isDone);
    if (trip.failCode !== undefined) ctx.fail(trip.failCode);
  },
});
