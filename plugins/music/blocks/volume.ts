import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';

export default defineBlock({
  name: 'volume',
  palette: 'volume',
  shape: 'value',
  gives: 'number',
  // The volume this turtle's next note plays at, 0 to 100, as `set-volume`, `accent` and `crescendo` leave it.
  run: (ctx) => ctx.memory(musicMemory).volume,
});
