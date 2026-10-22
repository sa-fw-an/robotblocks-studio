import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';

export default defineBlock({
  name: 'note-value',
  palette: 'rhythm',
  shape: 'value',
  gives: 'number',
  belongsInside: ['music.note'],
  // As in v3: inside a note, its value with dots and tuplets but not swing; outside, the last note's value; 0 before any.
  run(ctx) {
    const thread = ctx.memory(musicMemory);
    return thread.building?.beforeSwing ?? thread.lastNoteValue ?? 0;
  },
});
