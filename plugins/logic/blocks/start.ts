import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'start',
  palette: 'action',
  shape: 'start',
  // A start block has no name at first, so the slot hides until a name is added (08 §4.2).
  slots: { name: { type: 'text', default: '', optional: true } },
  trigger: 'play',
});
