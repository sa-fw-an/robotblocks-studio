import { defineBlock } from '@rbs/plugin-api';
import { barAt, countStartOf } from '../bar-place';
import musicMemory from '../memory';
import { settingsOf } from '../player';
import { meterOf } from '../thread-state';

export default defineBlock({
  name: 'bar-count',
  palette: 'meter',
  shape: 'value',
  gives: 'number',
  // The bar this thread is in, from 1, counted from the exact place in the music.
  run(ctx) {
    const thread = ctx.memory(musicMemory);
    const meter = meterOf(settingsOf(ctx), thread);
    return barAt(thread.wholeNotesPlayed, countStartOf(thread), meter);
  },
});
