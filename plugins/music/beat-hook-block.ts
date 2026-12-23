import { defineBlock } from '@rbs/plugin-api';
import { addBeatHook } from './beat-hooks';
import { ACTION_SLOT } from './block-slots';

/** A block that starts an action on every beat, every note or every weak beat from here on. */
export function beatHookBlock(name: string, every: 'beat' | 'note' | 'weak-beat') {
  return defineBlock({
    name,
    palette: 'meter',
    shape: 'command',
    slots: { action: ACTION_SLOT },
    run(ctx, { action }) {
      addBeatHook(ctx, { every, action });
    },
  });
}
