import { defineBlock } from '@rbs/plugin-api';
import type { StageService } from '../services';

export default defineBlock({
  name: 'right',
  palette: 'stage',
  shape: 'value',
  gives: 'number',
  run(ctx) {
    return ctx.service<StageService>('stage').edges().right;
  },
});
