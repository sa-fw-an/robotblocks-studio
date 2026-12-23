import { defineBlock } from '@rbs/plugin-api';
import { countNotesInside } from '../count-notes';

export default defineBlock({
  name: 'note-count-inside',
  palette: 'meter',
  shape: 'value',
  gives: 'number',
  mouths: ['do'],
  // Rests count too, and notes a tie joins count as the one note they sound as.
  run: (ctx) => countNotesInside(ctx).notes,
});
