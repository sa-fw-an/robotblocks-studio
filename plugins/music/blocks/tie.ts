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
  // The notes inside are collected first, so a pitch two back-to-back notes share is held, not struck again.
  // Inside a tuplet, the tie joins only its own part of the tuplet's list.
  *run(ctx) {
    const thread = ctx.memory(musicMemory);
    const outer = thread.tied;
    const collected = outer ?? [];
    const first = collected.length;
    thread.tied = collected;
    const signal = yield* ctx.runMouth('do');
    collected.splice(first, collected.length - first, ...joinTiedNotes(collected.slice(first)));
    thread.tied = outer;
    if (outer === null) yield* playCollectedNotes(playerForBlock(ctx), collected);
    return signal;
  },
});
