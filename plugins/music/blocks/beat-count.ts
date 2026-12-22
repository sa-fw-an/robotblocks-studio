import { defineBlock } from '@rbs/plugin-api';
import { beatOfBar, countStartOf } from '../bar-place';
import musicMemory from '../memory';
import { settingsOf } from '../player';
import { meterOf } from '../thread-state';

export default defineBlock({
  name: 'beat-count',
  palette: 'meter',
  shape: 'value',
  gives: 'number',
  // The beat of the bar this thread is on, from 1, counted from the exact place in the music.
  run(ctx) {
    const thread = ctx.memory(musicMemory);
    const meter = meterOf(settingsOf(ctx), thread);
    return beatOfBar(thread.wholeNotesPlayed, countStartOf(thread), meter);
  },
});
