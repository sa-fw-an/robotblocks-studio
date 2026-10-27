import { defineBlock } from '@rbs/plugin-api';
import { listMembers } from '../members';

export default defineBlock({
  name: 'thread-count',
  palette: 'ensemble',
  shape: 'value',
  gives: 'number',
  run: (ctx) => listMembers(ctx).length,
});
