import { addFractions, defineBlock, multiplyFractions } from '@rbs/plugin-api';
import { noteValueSlot } from '../block-slots';
import musicMemory from '../memory';
import { noteValueOrFail } from '../note-value';
import { playCollectedNotes } from '../play-note';
import { playerForBlock } from '../player';
import { fitTuplet } from '../tuplet-fit';

export default defineBlock({
  name: 'tuplet',
  palette: 'rhythm',
  shape: 'holder',
  slots: { value: noteValueSlot('1/2') },
  mouths: ['do'],
  // As v3's tuplet: the notes inside are collected first, then all fit into this one value, each keeping its share (07 §6.2).
  *run(ctx, { value }) {
    const thread = ctx.memory(musicMemory);
    const total = multiplyFractions(noteValueOrFail(ctx, value), thread.lengthFactor);
    const outer = thread.tied;
    const collected = outer ?? [];
    const first = collected.length;
    const startPlace = thread.wholeNotesPlayed;
    thread.tied = collected;
    const signal = yield* ctx.runMouth('do');
    const fitted = fitTuplet(playerForBlock(ctx), collected.slice(first), startPlace, total);
    collected.splice(first, collected.length - first, ...fitted);
    if (fitted.length > 0) thread.wholeNotesPlayed = addFractions(startPlace, total);
    thread.tied = outer;
    if (outer === null) yield* playCollectedNotes(playerForBlock(ctx), collected);
    return signal;
  },
});
