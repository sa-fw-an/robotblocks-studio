import { defineBlock } from '@rbs/plugin-api';
import type { StageBlocksService } from '../stage-booking';

export default defineBlock({
  name: 'scroll',
  palette: 'stage',
  shape: 'command',
  slots: {
    x: { type: 'number', default: 100 },
    y: { type: 'number', default: 0 },
  },
  run(ctx, { x, y }) {
    ctx.service<StageBlocksService>('stage').scroll(ctx.now(), { x, y });
  },
});
