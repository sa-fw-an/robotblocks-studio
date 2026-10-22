import { defineBlock, divideFractions } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { settingsOf } from '../player';
import { meterOf } from '../thread-state';

export default defineBlock({
  name: 'beat-count',
  palette: 'meter',
  shape: 'value',
  gives: 'number',
  // The beat of the bar this thread is on, from 1, counted from the exact place in the music (07 §7).
  run(ctx) {
    const thread = ctx.memory(musicMemory);
    const meter = meterOf(settingsOf(ctx), thread);
    const beats = divideFractions(thread.wholeNotesPlayed, meter.beatValue);
    return (Math.floor(beats.top / beats.bottom) % meter.beatsPerBar) + 1;
  },
});
