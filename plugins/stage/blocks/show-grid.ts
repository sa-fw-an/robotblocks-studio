import { defineBlock } from '@rbs/plugin-api';
import type { StageBlocksService } from '../stage-booking';
import { GRID_KINDS } from '../stage-picture';

export default defineBlock({
  name: 'show-grid',
  palette: 'stage',
  shape: 'command',
  slots: { grid: { type: 'dropdown', default: 'cartesian', options: GRID_KINDS } },
  run(ctx, { grid }) {
    const kind = GRID_KINDS.find((known) => known === grid);
    if (kind === undefined) return ctx.fail('noSuchGrid', { grid });
    ctx.service<StageBlocksService>('stage').showGrid(ctx.now(), kind);
  },
});
