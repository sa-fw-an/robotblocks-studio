import { defineBlock } from '@rbs/plugin-api';
import { ACTION_SLOT } from '../block-slots';
import { addBeatHook } from '../beat-hooks';

export default defineBlock({
  name: 'on-strong-beat',
  palette: 'meter',
  shape: 'command',
  slots: {
    beat: { type: 'number', default: 1, rules: { min: 1, whole: true }, quickPicks: [1, 2, 3, 4] },
    action: ACTION_SLOT,
  },
  // Starts the action at the start of this beat of every bar, counted after the pickup (07 §7).
  run(ctx, { beat, action }) {
    addBeatHook(ctx, { every: 'strong-beat', beat, action });
  },
});
