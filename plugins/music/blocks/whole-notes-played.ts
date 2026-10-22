import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';

export default defineBlock({
  name: 'whole-notes-played',
  palette: 'meter',
  shape: 'value',
  gives: 'number',
  run: (ctx) => ctx.memory(musicMemory).wholeNotesPlayed,
});
