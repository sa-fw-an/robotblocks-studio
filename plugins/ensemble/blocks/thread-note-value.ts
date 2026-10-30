import { defineBlock } from '@rbs/plugin-api';
import { playedBy, THREAD_NAME_SLOTS } from '../members';

export default defineBlock({
  name: 'thread-note-value',
  palette: 'ensemble',
  shape: 'value',
  gives: 'number',
  slots: THREAD_NAME_SLOTS,
  // The value of the note the named turtle plays now, else its last one.
  run: (ctx, { name }) => playedBy(ctx, name).noteValue,
});
