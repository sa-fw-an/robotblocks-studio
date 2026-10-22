import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';

export default defineBlock({
  name: 'staccato-factor',
  palette: 'ornament',
  shape: 'value',
  gives: 'number',
  belongsInside: ['music.staccato'],
  // The length the staccato around this block gives each note, or 0 outside a staccato.
  run: (ctx) => ctx.memory(musicMemory).staccato ?? 0,
});
