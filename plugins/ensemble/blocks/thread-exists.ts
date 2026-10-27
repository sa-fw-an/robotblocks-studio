import { defineBlock } from '@rbs/plugin-api';
import { listMembers, THREAD_NAME_SLOTS } from '../members';

export default defineBlock({
  name: 'thread-exists',
  palette: 'ensemble',
  shape: 'yes-no',
  slots: THREAD_NAME_SLOTS,
  run: (ctx, { name }) => listMembers(ctx).some((member) => member.name === name),
});
