import { defineBlock } from '@rbs/plugin-api';
import { replaceHeap } from '../heaps';
import { readHeapText } from '../json-text';
import type { DataService } from '../services';

export default defineBlock({
  name: 'load-heap',
  palette: 'heap',
  shape: 'command',
  // A JSON or text file added to the project, holding a list like [1, 2, 3] (v3's load heap).
  slots: { file: { type: 'file', default: { asset: '' } } },
  run(ctx, { file }) {
    const text = ctx.service<DataService>('data').readFile(file);
    if (text === undefined) return ctx.fail('missingFile');
    replaceHeap(ctx, readHeapText(ctx, text));
  },
});
