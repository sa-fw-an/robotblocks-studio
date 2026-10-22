import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';

export default defineBlock({
  name: 'slur-factor',
  palette: 'ornament',
  shape: 'value',
  gives: 'number',
  belongsInside: ['music.slur'],
  // How much longer the slur around this block makes each note sound, or 0 outside a slur.
  run: (ctx) => ctx.memory(musicMemory).slur ?? 0,
});
