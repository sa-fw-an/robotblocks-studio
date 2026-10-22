import { defineBlock, divideFractions } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { settingsOf } from '../player';
import { meterOf } from '../thread-state';

export default defineBlock({
  name: 'beat-factor',
  palette: 'meter',
  shape: 'value',
  gives: 'number',
  belongsInside: ['music.note'],
  // How many beats the note this block is inside lasts, kept exact; 0 outside a note, as `note-value` gives.
  run(ctx) {
    const thread = ctx.memory(musicMemory);
    if (thread.building === null) return 0;
    return divideFractions(thread.building.value, meterOf(settingsOf(ctx), thread).beatValue);
  },
});
