import { defineBlock } from '@rbs/plugin-api';
import type { StageBlocksService } from '../stage-booking';

export default defineBlock({
  name: 'set-background',
  palette: 'stage',
  shape: 'command',
  slots: { color: { type: 'stage.color', default: 70 } },
  run(ctx, { color }) {
    const stage = ctx.service<StageBlocksService>('stage');
    const background = stage.readColor(color);
    if (background === undefined) return ctx.fail('notAColor');
    stage.setBackground(ctx.now(), background);
  },
});
