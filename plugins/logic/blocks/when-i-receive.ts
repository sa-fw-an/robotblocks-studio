import { defineBlock } from '@rbs/plugin-api';
import { BROADCAST_NAME_SLOT, BROADCAST_TRIGGER, isBroadcastNamed } from '../broadcasts';

export default defineBlock({
  name: 'when-i-receive',
  palette: 'action',
  shape: 'start',
  // Runs when a broadcast go block sends go.
  example: {
    name: 'logic.when-i-receive',
    inside: { do: [{ name: 'logic.print', slots: { value: 'got it' } }] },
  },
  slots: { name: BROADCAST_NAME_SLOT },
  trigger: {
    on: BROADCAST_TRIGGER,
    matches: (slots, data) => isBroadcastNamed(data, slots.name),
  },
});
