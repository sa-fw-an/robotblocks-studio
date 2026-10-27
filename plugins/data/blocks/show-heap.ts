import { defineBlock } from '@rbs/plugin-api';
import type { LogicService } from '../../logic/services';
import { heapOf } from '../heaps';
import { toJsonText } from '../json-text';

export default defineBlock({
  name: 'show-heap',
  palette: 'heap',
  shape: 'command',
  run(ctx) {
    ctx.service<LogicService>('logic').print(ctx, toJsonText(heapOf(ctx)));
  },
});
