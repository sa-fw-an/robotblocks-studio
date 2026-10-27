import { defineBlock } from '@rbs/plugin-api';
import { heapOf } from '../heaps';
import { toJsonText } from '../json-text';

export default defineBlock({
  name: 'heap',
  palette: 'heap',
  shape: 'value',
  gives: 'text',
  run: (ctx) => toJsonText(heapOf(ctx)),
});
