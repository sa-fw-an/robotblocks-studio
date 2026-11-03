import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'start',
  palette: 'action',
  shape: 'start',
  // Play runs what is inside.
  example: {
    name: 'logic.start',
    inside: { do: [{ name: 'logic.print', slots: { value: 'hello' } }] },
  },
  // A start block has no name at first, so the slot hides until a name is added (08 §4.2).
  slots: { name: { type: 'text', default: '', optional: true } },
  trigger: 'play',
});
