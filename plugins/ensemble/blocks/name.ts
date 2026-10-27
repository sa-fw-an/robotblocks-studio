import { defineBlock } from '@rbs/plugin-api';
import { listMembers, ownStack } from '../members';

export default defineBlock({
  name: 'name',
  palette: 'ensemble',
  shape: 'value',
  gives: 'text',
  // A thread that isn't a start stack's, like a broadcast's, has its own thread name.
  run(ctx) {
    const stack = ownStack(ctx);
    const member = listMembers(ctx).find((found) => found.stack === stack);
    return member?.name ?? ctx.thread.name;
  },
});
