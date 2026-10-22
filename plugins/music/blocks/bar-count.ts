import { defineBlock } from '@rbs/plugin-api';
import { barAt } from '../bar-place';
import musicMemory from '../memory';
import { settingsOf } from '../player';
import { meterOf } from '../thread-state';

export default defineBlock({
  name: 'bar-count',
  palette: 'meter',
  shape: 'value',
  gives: 'number',
  // The bar this thread is in, from 1, counted from the exact place in the music (07 §7).
  run(ctx) {
    const thread = ctx.memory(musicMemory);
    return barAt(thread.wholeNotesPlayed, thread.pickup, meterOf(settingsOf(ctx), thread));
  },
});
