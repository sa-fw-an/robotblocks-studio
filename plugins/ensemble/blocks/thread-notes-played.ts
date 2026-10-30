import { defineBlock } from '@rbs/plugin-api';
import { playedBy, THREAD_NAME_SLOTS } from '../members';

export default defineBlock({
  name: 'thread-notes-played',
  palette: 'ensemble',
  shape: 'value',
  gives: 'number',
  slots: THREAD_NAME_SLOTS,
  // How many whole notes the named turtle has played so far.
  run: (ctx, { name }) => playedBy(ctx, name).wholeNotesPlayed,
});
