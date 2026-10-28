import { defineBlock } from '@rbs/plugin-api';
import { playedBy, THREAD_NAME_SLOTS } from '../members';

export default defineBlock({
  name: 'thread-pitch',
  palette: 'ensemble',
  shape: 'value',
  gives: 'number',
  slots: THREAD_NAME_SLOTS,
  // v3's turtle pitch number: the last pitch the named turtle played, as a pitch number.
  run: (ctx, { name }) => playedBy(ctx, name).pitchNumber,
});
