import { defineBlock } from '@rbs/plugin-api';
import { heapOf } from '../heaps';
import { toJsonText } from '../json-text';
import type { DataService } from '../services';

export default defineBlock({
  name: 'save-heap',
  palette: 'heap',
  shape: 'command',
  slots: { file: { type: 'text', default: 'heap.json', rules: { notEmpty: true } } },
  run(ctx, { file }) {
    ctx.service<DataService>('data').saveFile(file, toJsonText(heapOf(ctx)));
  },
});
