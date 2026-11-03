import { defineBlock } from '@rbs/plugin-api';
import { broadcast, BROADCAST_NAME_SLOT } from '../broadcasts';

export default defineBlock({
  name: 'broadcast',
  palette: 'action',
  shape: 'command',
  // Starts every when I receive go stack.
  example: { name: 'logic.start', inside: { do: [{ name: 'logic.broadcast' }] } },
  slots: { name: BROADCAST_NAME_SLOT },
  run(ctx, { name }) {
    broadcast(ctx, name);
  },
});
