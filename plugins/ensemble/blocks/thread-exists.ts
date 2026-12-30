import { defineBlock } from '@rbs/plugin-api';
import { listMembers, NEW_THREAD_NAME_SLOTS } from '../members';

export default defineBlock({
  name: 'thread-exists',
  palette: 'ensemble',
  shape: 'yes-no',
  slots: NEW_THREAD_NAME_SLOTS,
  run: (ctx, { name }) => listMembers(ctx).some((member) => member.name === name),
});
