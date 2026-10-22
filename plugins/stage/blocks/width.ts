import { defineBlock } from '@rbs/plugin-api';
import type { StageService } from '../services';

export default defineBlock({
  name: 'width',
  palette: 'stage',
  shape: 'value',
  gives: 'number',
  run(ctx) {
    const edges = ctx.service<StageService>('stage').edges();
    return edges.right - edges.left;
  },
});
