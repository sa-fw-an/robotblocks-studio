import { defineBlock } from '@rbs/plugin-api';
import { BROADCAST_NAME_SLOT, BROADCAST_TRIGGER, isBroadcastNamed } from '../broadcasts';

export default defineBlock({
  name: 'when-i-receive',
  palette: 'action',
  shape: 'start',
  slots: { name: BROADCAST_NAME_SLOT },
  trigger: {
    on: BROADCAST_TRIGGER,
    matches: (slots, data) => isBroadcastNamed(data, slots.name),
  },
});
