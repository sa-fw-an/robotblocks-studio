import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'start',
  palette: 'action',
  shape: 'start',
  // v3's start has no name, so the slot hides until a name is added (08 §4.2).
  slots: { name: { type: 'text', default: '', optional: true } },
  trigger: 'play',
});
