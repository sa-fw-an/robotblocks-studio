import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { playCollectedNotes } from '../play-note';
import { playerForBlock } from '../player';
import { joinTiedNotes } from '../tie-join';

export default defineBlock({
  name: 'tie',
  palette: 'rhythm',
  shape: 'holder',
  mouths: ['do'],
  // The notes inside are collected first, so back-to-back notes of the same pitch become one long note.
  *run(ctx) {
    const thread = ctx.memory(musicMemory);
    if (thread.tied !== null) return yield* ctx.runMouth('do');
    thread.tied = [];
    const signal = yield* ctx.runMouth('do');
    const tied = thread.tied;
    thread.tied = null;
    yield* playCollectedNotes(playerForBlock(ctx), joinTiedNotes(tied));
    return signal;
  },
});
