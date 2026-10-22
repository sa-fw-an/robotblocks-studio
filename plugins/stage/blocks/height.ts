import { defineBlock } from '@rbs/plugin-api';
import type { StageService } from '../services';

export default defineBlock({
  name: 'height',
  palette: 'stage',
  shape: 'value',
  gives: 'number',
  run(ctx) {
    const edges = ctx.service<StageService>('stage').edges();
    return edges.top - edges.bottom;
  },
});
