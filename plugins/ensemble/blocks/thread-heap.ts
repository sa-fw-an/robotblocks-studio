import { defineBlock } from '@rbs/plugin-api';
import { dataServiceOf, findMember, THREAD_NAME_SLOTS } from '../members';

export default defineBlock({
  name: 'thread-heap',
  palette: 'ensemble',
  shape: 'value',
  gives: 'anything',
  slots: { ...THREAD_NAME_SLOTS, index: { type: 'number', default: 1 } },
  run: (ctx, { name, index }) =>
    dataServiceOf(ctx).readHeapEntry(ctx, findMember(ctx, name).stack, index),
});
