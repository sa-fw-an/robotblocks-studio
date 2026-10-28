import { defineBlock } from '@rbs/plugin-api';
import { noteValueSlot } from '../block-slots';
import { readNoteValue } from '../note-value';

// A plain value block for a note value, like 1/4, with the note wheel. v3 used a divide block here (04 §4.4).
export default defineBlock({
  name: 'fixed-note-value',
  palette: 'rhythm',
  shape: 'value',
  gives: 'number',
  plain: true,
  slots: { value: noteValueSlot('1/4') },
  run: (ctx, { value }) => readNoteValue(value) ?? ctx.fail('notNoteValue', { value }),
});
