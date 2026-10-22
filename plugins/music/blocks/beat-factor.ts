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
  // As in v3: how many beats the value `note-value` gives lasts, kept exact; 0 before any note.
  run(ctx) {
    const thread = ctx.memory(musicMemory);
    const noteValue = thread.building?.beforeSwing ?? thread.lastNoteValue;
    if (noteValue === null) return 0;
    return divideFractions(noteValue, meterOf(settingsOf(ctx), thread).beatValue);
  },
});
