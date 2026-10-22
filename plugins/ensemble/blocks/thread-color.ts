import { defineBlock } from '@rbs/plugin-api';
import { findMember, THREAD_NAME_SLOTS, turtleServiceOf } from '../members';

export default defineBlock({
  name: 'thread-color',
  palette: 'ensemble',
  shape: 'value',
  gives: 'number',
  slots: THREAD_NAME_SLOTS,
  run: (ctx, { name }) => turtleServiceOf(ctx).read(ctx, findMember(ctx, name).stack).hue,
});
