import { defineBlock } from '@rbs/plugin-api';
import { broadcast, BROADCAST_NAME_SLOT } from '../broadcasts';

export default defineBlock({
  name: 'broadcast',
  palette: 'action',
  shape: 'command',
  slots: { name: BROADCAST_NAME_SLOT },
  run(ctx, { name }) {
    broadcast(ctx, name);
  },
});
