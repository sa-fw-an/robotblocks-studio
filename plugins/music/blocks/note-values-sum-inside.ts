import { defineBlock } from '@rbs/plugin-api';
import { countNotesInside } from '../count-notes';

export default defineBlock({
  name: 'note-values-sum-inside',
  palette: 'meter',
  shape: 'value',
  gives: 'number',
  mouths: ['do'],
  // Kept exact in whole notes: a 1/4 and a 1/8 note give 3/8.
  run: (ctx) => countNotesInside(ctx).wholeNotes,
});
