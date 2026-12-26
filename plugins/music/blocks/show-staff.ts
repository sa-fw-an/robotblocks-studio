import { defineBlock } from '@rbs/plugin-api';
import type { StageGridsService } from '../../stage/services';
import { keySigns } from '../key-signature';
import { tuningForBlock } from '../pitch-for-blocks';
import { STAFF_NAMES, staffGrid } from '../staff-grid';

export default defineBlock({
  name: 'show-staff',
  palette: 'pitch',
  shape: 'command',
  slots: { staff: { type: 'dropdown', default: 'treble', options: STAFF_NAMES } },
  // The key signature is the thread's key when the block runs; a later key change leaves it.
  run(ctx, { staff }) {
    const name = STAFF_NAMES.find((known) => known === staff);
    if (name === undefined) return ctx.fail('notChoice', { value: staff });
    const grids =
      ctx.service<StageGridsService | undefined>('stage.grids') ??
      ctx.fail('needsPlugin', { plugin: 'stage' });
    grids.showRowGrid(ctx.now(), staffGrid(name, keySigns(tuningForBlock(ctx))));
  },
});
