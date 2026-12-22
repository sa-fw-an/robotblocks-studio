import { addFractions, defineBlock, multiplyFractions } from '@rbs/plugin-api';
import { meterStartAt } from '../bar-place';
import { noteValueSlot } from '../block-slots';
import musicMemory from '../memory';
import { noteValueOrFail } from '../note-value';
import { playCollectedNotes } from '../play-note';
import { playerForBlock, settingsOf } from '../player';
import { meterOf } from '../thread-state';
import { fitTuplet } from '../tuplet-fit';

export default defineBlock({
  name: 'tuplet',
  palette: 'rhythm',
  shape: 'holder',
  slots: { value: noteValueSlot('1/2') },
  mouths: ['do'],
  // The notes inside are collected first, then all fit into this one value, each keeping its share.
  *run(ctx, { value }) {
    const thread = ctx.memory(musicMemory);
    const total = multiplyFractions(noteValueOrFail(ctx, value), thread.lengthFactor);
    const outer = thread.tied;
    const collected = outer ?? [];
    const first = collected.length;
    const startPlace = thread.wholeNotesPlayed;
    const { meterStart } = thread;
    const meter = meterOf(settingsOf(ctx), thread);
    thread.tied = collected;
    const signal = yield* ctx.runMouth('do');
    // Fitting moves the places inside, so a meter change inside counts from the tuplet's start.
    if (thread.meterStart !== meterStart) {
      thread.meterStart = meterStartAt(startPlace, { pickup: thread.pickup, meterStart }, meter);
    }
    const fitted = fitTuplet(playerForBlock(ctx), collected.slice(first), startPlace, total);
    collected.splice(first, collected.length - first, ...fitted);
    if (fitted.length > 0) thread.wholeNotesPlayed = addFractions(startPlace, total);
    thread.tied = outer;
    if (outer === null) yield* playCollectedNotes(playerForBlock(ctx), collected);
    return signal;
  },
});
