import { defineBlock } from '@rbs/plugin-api';
import { ACTION_SLOT } from '../block-slots';
import { addBeatHook } from '../beat-hooks';

export default defineBlock({
  name: 'on-weak-beat',
  palette: 'meter',
  shape: 'command',
  slots: { action: ACTION_SLOT },
  run(ctx, { action }) {
    addBeatHook(ctx, { every: 'weak-beat', action });
  },
});
