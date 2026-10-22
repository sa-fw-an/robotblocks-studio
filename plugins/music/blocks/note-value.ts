import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';

export default defineBlock({
  name: 'note-value',
  palette: 'rhythm',
  shape: 'value',
  gives: 'number',
  belongsInside: ['music.note'],
  // Outside a note there is no note value, so it gives 0, as in v3.
  run: (ctx) => ctx.memory(musicMemory).building?.value ?? 0,
});
